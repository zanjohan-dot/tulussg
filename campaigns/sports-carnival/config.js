/*
 * Sports Carnival registration switch.
 *   api   Web-app address (…/exec) of the PUBLIC Apps Script deployment. Public by nature: it holds no secret.
 *   open  Shows the Register button on the carnival page.
 * open stays false until the project owner approves the launch. The Turnstile site key is not here: the backend sends it.
 * This only controls what the website SHOWS: the backend decides
 * by itself whether registration is open, closed or full, so nobody can get in by changing this file in a browser.
 */
window.CARNIVAL_CONFIG = {
  api: 'https://script.google.com/macros/s/AKfycbyfNVSW-KJTfZxsThY5AE9lY42RstGmg-DsNhSNjeALX5KzwryznGoJyOWF9J1z9D4/exec', // TulusSG Carnival LIVE
  open: false
};
