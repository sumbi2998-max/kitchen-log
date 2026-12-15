# Kitchen log: Google setup (one time, about 10 minutes)

This lets everyone sign in with Google and save their entries to their own Google Sheet.
It is free. You do it once; your housemates only need to be added as test users.

1. Go to https://console.cloud.google.com and sign in with your Google account.
2. Top left, click the project picker, then **New project**. Name it `Kitchen log`, click **Create**, and select it.
3. Open **APIs & Services → Library**. Search for and **Enable** both:
   - **Google Sheets API**
   - **Google Drive API**
4. Open **Google Auth Platform** (search for it in the top bar) and click **Get started**.
   - App name: `Kitchen log`. User support email: your email.
   - Audience: **External**.
   - Contact email: your email. Agree and **Create**.
5. In **Google Auth Platform → Audience**, leave it in **Testing**, and under **Test users** add the Gmail address of everyone in the household (including you). Up to 100 people.
6. In **Google Auth Platform → Data access**, click **Add or remove scopes** and tick `.../auth/drive.file` ("See, edit, create and delete only the specific Google Drive files you use with this app"). Save.
7. In **Google Auth Platform → Clients**, click **Create client**.
   - Application type: **Web application**. Name: `Kitchen log`.
   - **Authorized JavaScript origins**: add the app's address, for example `https://YOUR-GITHUB-NAME.github.io`
   - Click **Create** and copy the **Client ID** (it ends in `.apps.googleusercontent.com`).
8. Send the Client ID to Claude. It is not a password: it only identifies the app.

When someone signs in, Google will warn "Google hasn't verified this app". That is expected for a private app in Testing mode: tap **Continue**. Only people you added as test users can sign in.

# Installing the app on a phone

- **iPhone**: open the app link in Safari, tap the Share button, then **Add to Home Screen**.
- **Android**: open the app link in Chrome, tap the ⋮ menu, then **Add to Home screen** or **Install app**.

Then open it from the home screen, go to **Setup and export**, add names, sign in with Google, and tap **Add reminders to calendar**.
