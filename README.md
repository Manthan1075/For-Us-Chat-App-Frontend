# For Us Chat App frontend

React and Vite client for authenticated direct and group conversations, image and drawing messages, replies, reactions, personal highlights, and read/delivery receipts.

## Local setup

For Vercel, import this repository and set the project root directory to `Frontend`. Vercel uses `npm install`/`npm run build` and publishes `dist` (also configured in `vercel.json`). Set the production Render URL as the environment variable below, then redeploy after changing it:

```env
VITE_SERVER_URL=https://your-render-service.onrender.com
```

For push notifications, also provide the Firebase web app values and VAPID key:

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_VAPID=
```

Firebase values are optional when push notifications are not needed. The app asks for browser permission when each user enables notifications in their profile. Local development uses `VITE_SERVER_URL=http://localhost:5600`.
