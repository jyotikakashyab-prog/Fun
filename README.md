# Fun

## Firebase password reset links

The password reset screen in `index.html` verifies the reset code without
consuming it, then applies the new password only when the user submits the
form. In Firebase Console, configure Authentication **Templates → Password
reset** to use the deployed app URL as its custom action URL, and add the
deployed app's domain under Authentication **Authorized domains**. Firebase
appends the `mode=resetPassword` and `oobCode` query parameters.

To enable the login button, turn on Google under Firebase Authentication
**Sign-in method**.

## Video uploads

Stories, Snaps, and Reels store videos in Firebase Storage (up to 100 MB).
Enable Storage for the Firebase project and publish the rules in `storage.rules`
from Firebase Console → Storage → Rules before enabling video uploads. The app
uploads each video under the signed-in user's own `users/{uid}/...` directory.

Snap view durations close the media in the recipient's app; they cannot prevent
screenshots or copies of a media URL. Media is not automatically deleted from
Storage when the timer ends.