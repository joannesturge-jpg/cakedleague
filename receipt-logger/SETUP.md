# Receipt Logger setup

Do this on a computer, signed in to the Google account that should own the receipts.

1. **Make the project.** Go to https://script.google.com and click **New project**. Click "Untitled project" and name it `Receipts`.
2. **Paste the first file.** Delete everything in the `Code.gs` box, then paste in all of `Code.gs` from this folder.
3. **Set the PIN.** Near the top, change `CHANGE-ME` to 6 or more digits. Keep the quote marks. Save (Ctrl+S or Cmd+S).
4. **Paste the second file.** Next to **Files**, click **+**, then **HTML**. Name it exactly `Index` (capital I, no `.html`). Delete what's in it, paste in all of `Index.html`, and save.
5. **Run setup.** Click `Code.gs`, choose **setup** in the menu next to **Debug**, and click **Run**. Google asks for permission. If it says "Google hasn't verified this app", that's because you just made it: click **Advanced**, then **Go to Receipts**, tick any boxes shown, and allow. The log at the bottom should say "All set!" with links to your folder and sheet.
6. **Put it online.** Click **Deploy**, then **New deployment**. Click the gear, then **Web app**. Set **Execute as: Me** and **Who has access: Anyone** (not "Anyone with Google account"). Click **Deploy** and copy the **Web app URL**, which ends in `/exec`.
7. **Set up Dylan's phone.** Send Dylan the link and, separately, the PIN. Open it in Safari or Chrome, enter the PIN, then use **Add to Home Screen** from the browser menu.
8. **Test it.** Save one receipt with a photo, and check it in the `Business Receipts` folder in your Drive.

## Good to know

- Sorting, editing or deleting rows in the sheet is fine. Don't rearrange the columns or rename the `Receipts` tab.
- A "created by a Google Apps Script user" banner at the top of the app is normal and can't be removed.
- If a phone shows "Sorry, unable to open the file", it is usually because several Google accounts are signed in. Open the link in a private tab or another browser.
- **Changing the PIN or the code:** edit and save, then **Deploy > Manage deployments > pencil icon > Version: New version > Deploy**. This keeps the same link. Saving alone doesn't update the live app.
