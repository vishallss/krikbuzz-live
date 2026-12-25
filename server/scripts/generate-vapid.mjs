import { vapidKeys } from "../dist/services/webPush.js";
const keys = vapidKeys();
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}\nVAPID_PRIVATE_KEY=${keys.privateKey}`);

