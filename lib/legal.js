// Privacy Policy, Terms of Service and Data Deletion pages (URLs required in App settings > Basic).
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CONTACT = process.env.CONTACT_EMAIL || 'admin@woschsoftware.com';
const UPDATED = 'November 26, 2026';

const pages = {
  privacy: () => ({
    title: 'Privacy Policy',
    body: `
<p>Slace ("the App", "we") is a software service for owners of Instagram professional accounts. It lets them manage their own account: profile, publishing, comments, Direct messages, campaigns, automations and insights. This policy explains what data the App accesses through Meta, how it is used and how you can delete it.</p>
<h2>Your account</h2>
<p>To use the App you create an account with your name, phone, CPF or CNPJ, email and a password. The password is stored only as a secure hash (scrypt). We use these data to identify you, provide the service and contact you about your subscription. Card payments are processed by a payment provider; we do not store card numbers.</p>
<h2>Data we access</h2>
<p>When you choose <b>Connect Instagram</b>, log in and grant access, the App receives a Meta access token for the Instagram professional account(s) you select and uses it only for that account:</p>
<ul>
<li><b>Profile and media</b> (instagram_basic): username, name, profile picture, biography, follower/following/media counts and your posts with like and comment counts. We keep a daily follower count to show its evolution.</li>
<li><b>Publishing</b> (instagram_content_publish): when you click Publish or schedule a post, the image or video you upload and the caption you write are sent to Instagram. Uploaded files are kept on our server only until they are published and are deleted automatically within 7 days.</li>
<li><b>Comments</b> (instagram_manage_comments): comments on your posts, so you can read, reply, hide or delete them, and keyword automations that you configure.</li>
<li><b>Direct messages</b> (instagram_manage_messages): conversations people start with your account and private replies to comments, so you can read and answer them in the App. Messages received through webhooks are stored to show your inbox (last 300 messages per conversation) and deleted when you disconnect.</li>
<li><b>Insights</b> (instagram_manage_insights): account and post metrics such as reach, views, interactions and follower demographics, shown on demand.</li>
</ul>
<h2>How we use it</h2>
<p>Data is used only to display information and perform the actions you request inside the App, or automations you created yourself. The App never starts conversations with people who did not contact your account first. We do not sell data, use it for advertising, share it with third parties or transfer it to data brokers.</p>
<h2>Storage and security</h2>
<p>Access tokens are stored encrypted (AES-256-GCM) on our server and are never sent to your browser. A technical log of API calls (endpoint, status and error code, without tokens or message content) is kept for reliability monitoring.</p>
<h2>Deleting your data</h2>
<p>You can delete all data at any time in <b>Settings &rarr; Disconnect and delete my data</b>, by removing the App in your Facebook/Meta settings (Business integrations), or by following the <a href="/data-deletion">data deletion instructions</a>.</p>
<h2>Contact</h2>
<p>${esc(CONTACT)}</p>`,
  }),
  terms: () => ({
    title: 'Terms of Service',
    body: `
<p>By using Slace you agree to these terms.</p>
<h2>Service</h2>
<p>The App lets you manage Instagram professional accounts that you own or are authorized to manage: view profile and posts, publish and schedule content, manage comments, answer Direct messages and read insights.</p>
<h2>Your responsibilities</h2>
<p>Content you publish and messages you send through the App are posted on Instagram immediately (or at the time you schedule). You remain responsible for them and for complying with Instagram's Community Guidelines, Meta's Platform Terms and messaging policies, including the 24-hour messaging window. Automations only answer people who commented on your posts or messaged your account.</p>
<h2>Availability</h2>
<p>The App depends on Meta's APIs and is provided "as is". We may change or discontinue features at any time.</p>
<h2>Contact</h2>
<p>${esc(CONTACT)}</p>`,
  }),
  'data-deletion': (ctx) => ({
    title: 'Data Deletion Instructions',
    body: `
${ctx.code ? `<div class="box"><b>Deletion request ${esc(ctx.code)}</b><br>Status: ${ctx.deletion ? esc(ctx.deletion.status) + ' on ' + esc(ctx.deletion.at) : 'not found'}</div>` : ''}
<p>You can delete all data Slace stores about your Instagram account in any of these ways:</p>
<ol>
<li>In the App, open <b>Settings</b> and click <b>Disconnect and delete my data</b>. Your token, scheduled posts, automations, stored messages and follower history are deleted immediately.</li>
<li>On Facebook, go to <b>Settings &amp; privacy &rarr; Settings &rarr; Business integrations</b>, select <b>Slace</b> and click <b>Remove</b>. Meta notifies us and we delete your data automatically. You will receive a confirmation code that you can check on this page.</li>
<li>Email ${esc(CONTACT)} with the subject "Data deletion" and we will delete your data within 30 days.</li>
</ol>
<p>Data deletion callback URL: <code>${esc(ctx.baseUrl)}/meta/data-deletion</code></p>`,
  }),
};

export function legalPage(name, ctx) {
  const p = pages[name](ctx);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.title} · Slace</title>
<link rel="icon" type="image/x-icon" href="/favicon/favicon.ico?v=3"><link rel="icon" type="image/png" sizes="32x32" href="/favicon/icon-32.png?v=3"><link rel="apple-touch-icon" sizes="180x180" href="/favicon/apple-touch-icon.png?v=3">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Manrope:wght@300..800&display=swap" rel="stylesheet">
<style>
body{margin:0;background:#F7F8FA;color:#111318;font-family:Manrope,system-ui,sans-serif;line-height:1.7}
main{max-width:760px;margin:0 auto;padding:48px 20px 80px}
a{color:#0866FF}.brand{display:flex;gap:8px;align-items:center;text-decoration:none;color:#111318;font-size:18px;margin-bottom:40px}
.card{background:#fff;border:1px solid #E9EDF3;border-radius:18px;padding:32px}
h1{font-weight:400;letter-spacing:-1.2px;font-size:34px;margin:0 0 4px}h2{font-size:16px;margin:28px 0 6px}
small{color:#7B8495}.box{background:#EDF4FF;border-radius:12px;padding:14px 16px;margin:16px 0}code{background:#F2F4F8;padding:2px 6px;border-radius:6px}
</style></head><body><main>
<a class="brand" href="/"><img src="/brand/slace-logo-color.png" alt="Slace" height="38" style="height:38px;width:auto"></a>
<div class="card"><h1>${p.title}</h1><small>Last updated: ${UPDATED}</small>${p.body}</div>
<p style="margin-top:20px"><small><a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a> · <a href="/data-deletion">Data Deletion</a></small></p>
</main></body></html>`;
}
