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