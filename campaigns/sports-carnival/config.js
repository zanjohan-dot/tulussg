/*
 * Sports Carnival registration switch.
 *   api   Web-app address (…/exec) of the PUBLIC Apps Script deployment. Public by nature: it holds no secret.
 *   open  Shows the Register button on the carnival page.
 * Both stay empty/false until the project owner approves the launch. This only controls what the website SHOWS: the backend decides
 * by itself whether registration is open, closed or full, so nobody can get in by changing this file in a browser.
 */
window.CARNIVAL_CONFIG = { api: '', open: false };
