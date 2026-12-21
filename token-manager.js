// migrate-tokens.js
// Exchanges stored NON-expiring offline tokens for expiring tokens (Shopify "Option 2").
//
// DEFAULT IS A DRY RUN: it only lists what it would do and changes nothing.
//
//   node migrate.js --expect-key=86202d25                         dry run, all shops
//   node migrate.js --expect-key=86202d25 --shop=abc.myshopify.com --run   REAL, one shop
//   node migrate.js --expect-key=86202d25 --limit=5 --run                  REAL, 5 shops
//   node migrate.js --expect-key=86202d25 --all --run                      REAL, everything left
//
// --expect-key=<first characters of the Client ID of the app that owns these tokens>.
//   If SHOPIFY_API_KEY in .env does not start with it, the script stops before touching anything.
//   (This prevents running with the wrong app's credentials.)
// A real run with no --shop and no --limit needs --all as well.
//
// Safe to run again: shops that already have a refreshToken are skipped.
// Tokens are never printed.
//
// IMPORTANT: deploy tokenManager.js (and wire it into index.js) BEFORE using --run.
// Migrated tokens expire in about 1 hour, so the app must be able to refresh them.

import 'dotenv/config';
import { sessionsCollection, requestTokens, tokenFields } from './token-manager.js';

const args = Object.fromEntries(
    process.argv.slice(2).map((a) => {
        const [key, value] = a.replace(/^--/, '').split('=');
        return [key, value ?? true];
    })
);

const DRY_RUN = !args.run;
const LIMIT = args.limit ? Number(args.limit) : 0; // 0 = no limit
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const apiKey = String(process.env.SHOPIFY_API_KEY || '');
console.log(`App Client ID in .env starts with: ${apiKey.slice(0, 8) || '(missing)'}`);

if (args['expect-key'] && !apiKey.startsWith(String(args['expect-key']))) {
    console.error(
        `STOP: SHOPIFY_API_KEY does not start with "${args['expect-key']}". Wrong app credentials in .env. Nothing was changed.`
    );
    process.exit(1);
}
if (!DRY_RUN && !args.shop && !args.limit && !args.all) {
    console.error('STOP: a real run needs --shop=..., --limit=N or --all. Nothing was changed.');
    process.exit(1);
}

const OFFLINE_TYPE = 'urn:shopify:params:oauth:token-type:offline-access-token';

const query = {
    isOnline: false,
    refreshToken: { $exists: false },
    $or: [{ expires: { $exists: false } }, { expires: null }],
    migrationStatus: { $ne: 'skipped_invalid_token' },
};
if (args.shop) query.shop = args.shop;

const col = await sessionsCollection();
const docs = await col.find(query).limit(LIMIT).toArray();

console.log(`${DRY_RUN ? '[DRY RUN] ' : ''}Shops to migrate: ${docs.length}`);

const summary = { migrated: 0, skipped: 0, retryLater: 0, saveFailed: 0 };

for (const doc of docs) {
    if (DRY_RUN) {
        console.log(`[dry-run] would migrate ${doc.shop}`);
        continue;
    }

    // 1. Keep the old token inside the document (needed for the 7-day recovery)
    await col.updateOne(
        { id: doc.id, legacyAccessToken: { $exists: false } },
        { $set: { legacyAccessToken: doc.accessToken } }
    );

    // 2. Exchange the old token for an expiring token pair
    const result = await requestTokens(doc.shop, {
        grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
        subject_token: doc.accessToken,
        subject_token_type: OFFLINE_TYPE,
        requested_token_type: OFFLINE_TYPE,
        expiring: '1',
    });

    if (result.ok && result.data.access_token && result.data.refresh_token) {
        // 3. Save the new tokens straight away
        const update = await col.updateOne(
            { id: doc.id },
            {
                $set: {
                    ...tokenFields(result.data),
                    migratedAt: new Date(),
                    migrationStatus: 'migrated',
                },
            }
        );
        if (update.matchedCount === 1) {
            summary.migrated++;
            console.log(`migrated ${doc.shop}`);
        } else {
            summary.saveFailed++;
            console.error(
                `!! ${doc.shop}: exchange worked but saving failed. Run this script again for this shop within 7 days.`
            );
        }
    } else {
        const code = result.data?.error || `http_${result.status}`;
        const permanent =
            code === 'invalid_subject_token' || [401, 403, 404].includes(result.status);

        if (permanent) {
            // Usually a shop that uninstalled the app. The token is left untouched.
            await col.updateOne(
                { id: doc.id },
                { $set: { migrationStatus: 'skipped_invalid_token', migrationError: code } }
            );
            summary.skipped++;
            console.log(`skipped ${doc.shop} (${code})`);
        } else {
            summary.retryLater++;
            console.error(`${doc.shop}: failed (${code}), run the script again later`);
            if (result.status === 429) await sleep(5000);
        }
    }

    await sleep(300); // go slowly
}

console.log(DRY_RUN ? 'Dry run finished. Nothing was changed.' : summary);
process.exit(0);