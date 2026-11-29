// Google sign-in lands here in a popup: hand the one-time code to My Wallet and close.
(function () {
  var params = new URLSearchParams(location.search);
  var message = { type: 'my-wallet-auth', code: params.get('code'), error: params.get('error') };
  if (window.opener) {
    window.opener.postMessage(message, location.origin);
    window.close();
  }
  document.getElementById('msg').textContent = 'You can close this window and go back to My Wallet.';
})();
