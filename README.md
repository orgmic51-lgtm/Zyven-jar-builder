# Zyven Plugins

A cyan-and-white Minecraft resource marketplace for Java server plugins and schematics.

## Features
- Persistent accounts and login sessions stored in PostgreSQL.
- Upload Minecraft plugin `.jar`, WorldEdit `.schem`, and Sponge `.schematic` files.
- Marketplace categories: All, Free, Premium, and Schematic.
- Premium downloads are restricted to Premium and Admin ranks.
- Creator uploads, search, download counts, and admin rank management.
- Animated, responsive mobile-first interface.
- Existing accounts and old JAR-library metadata are imported from the previous `db.json` when the old persistent disk is available.

## Deploy on Render
This app requires a PostgreSQL database and a persistent disk for uploaded files.

The included `render.yaml` declares a PostgreSQL database, a 1 GB persistent disk mounted at `/var/data`, and the `DATABASE_URL` connection. If your existing Render service was created manually and does not apply Blueprint resource changes, create/attach these resources in the Render dashboard:
1. Create a PostgreSQL database named `zyven-plugins-db`.
2. Add its **Internal Database URL** to the web service as `DATABASE_URL`.
3. Add a persistent disk mounted at `/var/data` and set `DATA_DIR=/var/data`.
4. Set `ADMIN_EMAIL` to the email address that should receive the first Admin rank.
5. Redeploy the service.

The service must be Docker runtime. Do not deploy as a static site.

## Ranks
- `free`: browse and download Free resources and Schematics.
- `premium`: can also download Premium resources.
- `admin`: can download all resources and manage member ranks in the Admin panel.

Set `ADMIN_EMAIL` in Render before registering/logging in with that email. Existing account with that email is promoted to Admin at startup. Admins can assign Free, Premium, or Admin rank from the Admin panel.

## Upload policy
Only upload resources you own or have permission to distribute. Uploaded files are stored on the persistent disk; metadata, accounts, and sessions are stored in PostgreSQL. Maximum upload size is 100 MB.
