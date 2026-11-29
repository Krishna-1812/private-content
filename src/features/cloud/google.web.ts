import { CloudError } from './api';

/**
 * Google sign-in on the web: a popup runs the Google round trip on our own
 * server and posts the one-time code back (public/auth-done.js). The page
 * itself never reloads, so an unlocked vault stays unlocked.
 */
export function googleCode(mode: 'user' | 'admin'): Promise<string> {
  const start = `/api/auth/google/start?mode=${mode}&return=${encodeURIComponent(`${location.origin}/auth-done.html`)}`;
  const popup = window.open(start, 'my-wallet-google', 'popup,width=480,height=680');
  if (!popup) return Promise.reject(new CloudError('Allow pop-ups for this site to sign in with Google', 0));
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = () => {
      settled = true;
      window.removeEventListener('message', onMessage);
      clearInterval(poll);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== 'my-wallet-auth') return;
      done();
      if (e.data.code) resolve(e.data.code as string);
      else reject(new CloudError(String(e.data.error ?? 'Google sign-in failed'), 0));
    };
    const poll = setInterval(() => {
      // Google's pages may cut the link to the popup (Cross-Origin-Opener-
      // Policy), and then `closed` reads true while the person is still
      // signing in. So it only counts once this window has the focus back,
      // which is what closing the popup does. The popup closes itself right
      // after posting, so give the message a moment.
      if (popup.closed && document.hasFocus())
        setTimeout(() => {
          if (settled || !document.hasFocus()) return;
          done();
          reject(new CloudError('Google sign-in was cancelled', 0));
        }, 1500);
    }, 600);
    window.addEventListener('message', onMessage);
  });
}
