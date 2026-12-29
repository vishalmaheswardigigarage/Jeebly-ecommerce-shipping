import { LATEST_API_VERSION } from "@shopify/shopify-api";
import { shopifyApp } from "@shopify/shopify-app-express";
import { MemorySessionStorage } from "@shopify/shopify-app-session-storage-memory";

// import { SQLiteSessionStorage } from "@shopify/shopify-app-session-storage-sqlite";  // Import SQLite session storage
import { restResources } from "@shopify/shopify-api/rest/admin/2024-07";
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { MongoDBSessionStorage } from "@shopify/shopify-app-session-storage-mongodb";


// const MONGO_URI = "mongodb+srv://shekharpareek:nRJxxajEi8zuZhBL@cluster0.yo9hd.mongodb.net/myDatabase?retryWrites=true&w=majority";
const MONGO_URI = 'mongodb+srv://vishalmaheshwar:Newday@123@jeebly-app.z0e08.mongodb.net/?retryWrites=true&w=majority&appName=Jeebly-app'
const DB_NAME = "jeebly-app";
dotenv.config();  // Load environment variables..


// /// Manually create __dirname for ES module
// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

// // Use the writable /tmp directory for SQLite storage
// const dbDirectory = '/tmp';

// // Ensure the directory exists (although /tmp typically exists on most systems)
// if (!fs.existsSync(dbDirectory)) {
//   fs.mkdirSync(dbDirectory);  // Should succeed as /tmp is writable
// }

// Define the full path to the SQLite database file in /tmp
// const dbPath = path.join(dbDirectory, 'sessions.db');
// const sessionDb = new SQLiteSessionStorage(dbPath);  // Use SQLite session storage in /tmp

const shopify = shopifyApp({
  
  api: {
    apiVersion: LATEST_API_VERSION,
    apiKey: process.env.SHOPIFY_API_KEY,
    apiSecretKey: process.env.SHOPIFY_API_SECRET,
    scopes: process.env.SHOPIFY_SCOPES,
    hostName: process.env.SHOPIFY_HOST,
    restResources,
  },
  auth: {
    path: "/api/auth",
    callbackPath: "/api/auth/callback",
  },
  webhooks: {
    path: "/api/webhooks",
  },
  future: {
    expiringOfflineAccessTokens: true,
  },
  sessionStorage: new MongoDBSessionStorage(MONGO_URI, DB_NAME)
//  sessionStorage: new MemorySessionStorage() //this isthe last memory storage
});

async function createWebhook(shop, accessToken) {
  const client = new shopify.Clients.Rest(shop, accessToken);

  try {
    const response = await client.post({
      path: 'webhooks',
      data: {
        webhook: {
          topic: 'orders/create',
          address: 'https://yourapp.com/webhooks/orders/create',
          format: 'json'
        }
      },
      type: shopify.Clients.Rest.DataType.JSON,
    });
    // console.log('Webhook created:', response.body);
  } catch (error) {
    console.error('Failed to create webhook:', error);
  }
}

export default shopify;


// 2026 latest expiry token issue fixing

// import {
//   ApiVersion,
//   RequestedTokenType,
// } from "@shopify/shopify-api";
// import { shopifyApp } from "@shopify/shopify-app-express";
// import { restResources } from "@shopify/shopify-api/rest/admin/2026-07";
// import 'dotenv/config';
// import { MongoDBSessionStorage } from "@shopify/shopify-app-session-storage-mongodb";


// const requiredEnvironmentVariables = [
//   "SHOPIFY_API_KEY",
//   "SHOPIFY_API_SECRET",
//   "SHOPIFY_SCOPES",
//   "SHOPIFY_HOST",
// ];

// const missingEnvironmentVariables = requiredEnvironmentVariables.filter(
//   (name) => !process.env[name],
// );

// if (missingEnvironmentVariables.length > 0) {
//   throw new Error(
//     `Missing required environment variables: ${missingEnvironmentVariables.join(", ")}`,
//   );
// }

// const mongoUri = process.env.MONGODB_URI || process.env.DB_URI;

// if (!mongoUri) {
//   throw new Error("Missing required environment variable: DB_URI (or MONGODB_URI)");
// }

// const sessionStorage = new MongoDBSessionStorage(
//   new URL(mongoUri),
//   process.env.MONGODB_DATABASE || process.env.DB_NAME || "jeebly-app",
// );


// // /// Manually create __dirname for ES module
// // const __filename = fileURLToPath(import.meta.url);
// // const __dirname = path.dirname(__filename);

// // // Use the writable /tmp directory for SQLite storage
// // const dbDirectory = '/tmp';

// // // Ensure the directory exists (although /tmp typically exists on most systems)
// // if (!fs.existsSync(dbDirectory)) {
// //   fs.mkdirSync(dbDirectory);  // Should succeed as /tmp is writable
// // }

// // Define the full path to the SQLite database file in /tmp
// // const dbPath = path.join(dbDirectory, 'sessions.db');
// // const sessionDb = new SQLiteSessionStorage(dbPath);  // Use SQLite session storage in /tmp

// const shopify = shopifyApp({
//   api: {
//     apiVersion: ApiVersion.July26,
//     apiKey: process.env.SHOPIFY_API_KEY,
//     apiSecretKey: process.env.SHOPIFY_API_SECRET,
//     scopes: process.env.SHOPIFY_SCOPES,
//     hostName: process.env.SHOPIFY_HOST,
//     restResources,
//   },
//   auth: {
//     path: "/api/auth",
//     callbackPath: "/api/auth/callback",
//   },
//   webhooks: {
//     path: "/api/webhooks",
//   },
//   sessionStorage,
//   future: {
//     expiringOfflineAccessTokens: true,
//   },
// });

// function getOfflineSessionId(shop) {
//   return shopify.api.session.getOfflineId(shop);
// }

// export const tokenManager = {
//   getOfflineSession(shop) {
//     return shopify.ensureValidOfflineSession(shop);
//   },
//   async getAccessToken(shop) {
//     const session = await shopify.ensureValidOfflineSession(shop);
//     return session?.accessToken ?? null;
//   },
//   saveSession(session) {
//     return sessionStorage.storeSession(session);
//   },
//   deleteOfflineSession(shop) {
//     return sessionStorage.deleteSession(getOfflineSessionId(shop));
//   },
//   async migrateOfflineToken(shop, sessionToken) {
//     const shopDomain = String(shop).trim().toLowerCase();
//     if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shopDomain)) {
//       throw new Error("Provide the shop's myshopify.com domain");
//     }

//     const session = await sessionStorage.loadSession(getOfflineSessionId(shopDomain));
//     if (!session || session.isOnline || !session.accessToken) {
//       throw new Error(`No offline Shopify session found for ${shopDomain}`);
//     }

//     if (session.refreshToken && session.refreshTokenExpires) {
//       return { shop: shopDomain, migrated: false, reason: "already-expiring" };
//     }

//     let migratedSession;
//     try {
//       ({ session: migratedSession } =
//         await shopify.api.auth.migrateToExpiringToken({
//           shop: shopDomain,
//           nonExpiringOfflineAccessToken: session.accessToken,
//         }));
//     } catch (error) {
//       const invalidSubjectToken =
//         error?.response?.code === 400 &&
//         error?.response?.body?.error === "invalid_subject_token";

//       if (!invalidSubjectToken) {
//         throw error;
//       }

//       if (!sessionToken) {
//         throw new Error(
//           `Shopify rejected the stored offline token for ${shopDomain}, and the request has no Shopify session token to obtain a replacement`,
//           { cause: error },
//         );
//       }

//       console.warn(
//         `Stored offline token rejected for ${shopDomain}; requesting an expiring token from the authenticated Shopify session`,
//       );

//       ({ session: migratedSession } = await shopify.api.auth.tokenExchange({
//         shop: shopDomain,
//         sessionToken,
//         requestedTokenType: RequestedTokenType.OfflineAccessToken,
//         expiring: true,
//       }));
//     }

//     const saved = await sessionStorage.storeSession(migratedSession);
//     if (!saved) {
//       throw new Error("Could not save the migrated Shopify session to MongoDB");
//     }

//     return {
//       shop: shopDomain,
//       migrated: true,
//       expiresAt: migratedSession.expires?.toISOString(),
//     };
//   },
// };

// export default shopify;