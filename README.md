<p align="center">
  <img src="banner.svg" alt="ig-socket" width="100%">
</p>

<h1 align="center">ig-socket</h1>

<p align="center">
  <strong>Instagram Web DMs for Node.js</strong><br>
  A Baileys-style API for interacting with Instagram.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-18%2B-111111?style=for-the-badge&logo=nodedotjs&logoColor=ff1744" alt="Node.js 18+">
  <img src="https://img.shields.io/badge/JavaScript-111111?style=for-the-badge&logo=javascript&logoColor=ff1744" alt="JavaScript">
  <img src="https://img.shields.io/badge/License-MIT-111111?style=for-the-badge&logo=opensourceinitiative&logoColor=ff1744" alt="MIT License">
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.es.md">Español</a>
</p>

---

> [!CAUTION]
> **Unofficial project.** Not affiliated with Instagram or Meta. Automating accounts may violate Instagram's terms and result in restrictions or account suspension. Use a test account and avoid spam.

## Contents

- [Installation](#installation)
- [Quick start](#quick-start)
- [Connection](#connection)
- [Anti-ban](#anti-ban-v05)
- [Authentication and sessions](#authentication-and-sessions)
- [Events](#events)
- [Message structure](#message-structure)
- [Sending messages](#sending-messages)
- [Available features](#available-features)
- [License](#license)

## Installation

Requires **Node.js 18 or newer**.

```bash
npm install
```

Run the example:

```bash
IG_USER=your_user node examples/bot.js
# best: import browser cookies (logged in on your browser)
IG_USER=your_user IG_COOKIE_FILE=./starlight-cookies.json node examples/bot.js
# last resort only:
IG_USER=your_user IG_PASS=your_password node examples/bot.js
```

The password is only required for the initial login. Once a session has been saved, reconnecting never repeats the password login.

## Quick start

```js
const { makeIGSocket, useMultiUserAuthState } = require('ig-socket')

const sock = makeIGSocket({
  auth: useMultiUserAuthState('./auth_info', 'your_user'),
  // recommended: cookies exported from a browser where you are already logged in
  cookieFile: './starlight-cookies.json',
  // last resort only — see "Anti-ban" below:
  // credentials: { username: 'your_user', password: process.env.IG_PASS },
  logger: console
})

sock.ev.on('messages.upsert', async ({ messages }) => {
  for (const m of messages) {
    if (m.text === 'ping') {
      await sock.sendMessage(m.from, { text: 'pong' }, { quoted: m })
    }
  }
})

sock.connect().catch(console.error)
```

## Connection

`connect()` resolves authentication in this order (the same safe order the reference bot used for months without a ban):

1. Saved session from the auth-state (`creds.key`)
2. The `cookies` object, if you passed one
3. The `cookieFile` JSON export (browser cookies)
4. Only if there is nothing else: password login — guarded by the anti-ban rules

### Browser cookies

```js
makeIGSocket({
  auth,
  cookies: {
    sessionid: '...',
    ds_user_id: '...',
    csrftoken: '...'
  }
})
```

Or point to a JSON export from your browser (cookie-editor extensions, starlight exports, etc.):

```js
makeIGSocket({ auth, cookieFile: './cookies.json' })
```

With `autoFindCookieFile: true` the socket also looks for a `*.json` file whose name contains `cookies`, `starlight` or `session` next to the project and imports the newest one.

### Username and password

```js
makeIGSocket({
  auth,
  credentials: {
    username,
    password,
    onTwoFactor: async () => askTheCode(),
    onCheckpoint: async () => askTheCode()
  }
})
```

Password-based authentication may trigger CAPTCHA or checkpoint challenges. If that happens, browser cookies are generally the better option.

## Anti-ban (v0.5)

The protocol layer of this library is identical to the reference bot that ran for months without a ban: same headers, same send spacing (550 ms per chat), same 10 s inbox polling with jittered heartbeat, same rate-limit backoff. What bans accounts is almost always the **login flow**, and that is what v0.5 fixes:

1. **Never password-login when a session exists.** `connect()` always reuses the saved session or imported browser cookies first. A scripted password login from Node is the single biggest trigger for the `AuthPlatformAntiScriptingException` CAPTCHA and for checkpoints.
2. **Login guard (persistent).** Every password login is recorded in `<authFolder>/login-guard.json`:
   - After any failed login: 30-minute cooldown.
   - If Instagram asked for the anti-automation CAPTCHA or blocked the login: 6-hour cooldown.
   - Maximum 3 password logins per day.
   - While the cooldown is active, `connect()` refuses to log in and tells you how long to wait.
3. **No automatic retries.** If the session dies, the socket does **not** re-login by itself (`autoReconnect: false` by default; `sock.reconnect()` also only reuses saved sessions and never repeats password login). Retrying a flagged login makes the IP/account block worse.
4. **Recommended usage:** keep the bot running on the same machine/IP you normally use, import cookies from your own browser (not someone else's), and only fall back to password login when nothing else works.

To disable password login completely (safest):

```js
makeIGSocket({ auth, cookieFile: './cookies.json', allowPasswordLogin: false })
```

### Configuration

| Option | Default | Description |
| --- | --- | --- |
| `auth` | Required | Session storage configuration |
| `cookies` | — | Cookies used during initial authentication |
| `cookieFile` | — | Path to a browser cookie export (JSON with `sessionid`) |
| `autoFindCookieFile` | `false` | Auto-import the newest `*cookies*|*starlight*|*session*.json` next to the project |
| `credentials` | — | Username and password (last resort) |
| `allowPasswordLogin` | `true` | `false` = this socket never does password login |
| `autoReconnect` | `false` | Allow reconnecting; even then it never re-logins by password |
| `loginGuard` | — | `{ cooldownMs, maxPerDay }` overrides for the login guard |
| `logger` | — | Logger object with `warn()` |
| `followBack` | `false` | Automatically follow new followers back |
| `markOwnMessages` | `false` | Emit messages sent by your own account |
| `clientOptions` | — | Client settings: `userAgent`, `timeoutMs`, `retries` |

## Authentication and sessions

Sessions are stored separately for each account.

```text
auth_info/
├── user_one/
│   └── creds.key
└── user_two/
    └── creds.key
```

The `creds.key` file contains the saved authentication data in JSON format.

```json
{
  "username": "user_one",
  "userId": "1234567890",
  "viewerFbid": "...",
  "cookies": {
    "sessionid": "1234567890%3AabcDEF%3A17%3A...",
    "ds_user_id": "1234567890"
  },
  "userCache": {},
  "decoded": {
    "sessionid": "1234567890:abcDEF:17:...",
    "ds_user_id": "1234567890"
  }
}
```

The `cookies` object keeps the original values received from Instagram. The `decoded` object contains their URL-decoded equivalents.

> [!WARNING]
> **Keep your session files private.** `creds.key` is not encrypted and provides access to the account. Never upload it to GitHub, share it, or include it in public archives.

### Storage methods

| Method | Storage |
| --- | --- |
| `useMultiUserAuthState(root, username)` | `<root>/<username>/creds.key` |
| `useFileAuthState(folder)` | `<folder>/creds.key` |
| Custom storage | Your own `{ load, save, clear }` implementation |

An existing `creds.json` file is migrated to `creds.key` on the next save.

### Multiple accounts

```js
for (const user of ['user_one', 'user_two']) {
  const sock = makeIGSocket({
    auth: useMultiUserAuthState('./auth_info', user)
  })

  await sock.connect()
}
```

Each account needs an existing session, cookies, or login credentials.

## Events

The socket exposes an event emitter through `sock.ev`.

| Event | Payload |
| --- | --- |
| `connection.update` | `{ connection: 'connecting' \| 'open' \| 'close', user, lastDisconnect }` |
| `messages.upsert` | `{ type: 'notify', messages }` |
| `creds.update` | Emitted after session changes are saved |
| `connection.error` | `InstagramError` |
| `connection.ratelimit` | Rate limit information |
| `call` | Incoming call notification |

Session persistence is handled automatically.

## Message structure

| Property | Description |
| --- | --- |
| `m.from` | Chat identifier used for replies |
| `m.sender` | `{ userId, username, fullName }` |
| `m.key` | `{ remoteJid, id, fromMe, participant }` |
| `m.message` | Original message content |
| `m.type` | Message type |
| `m.text` | Extracted text |
| `m.mediaUrl` | Media URL, when available |

To inspect the content type:

```js
const { proto } = require('ig-socket')
const type = proto.getContentType(m.message)
```

This may return values such as `conversation`, `imageMessage`, and other supported message types.

## Sending messages

`sendMessage()` supports text, replies, mentions, media, reactions, and other message types.

### Text

```js
const jid = m.from

await sock.sendMessage(jid, { text: 'Hello' })
await sock.sendMessage(jid, { text: 'Reply' }, { quoted: m })
```

### Mentions

```js
await sock.sendMessage(jid, {
  text: 'Hi @ana',
  mentions: [{ username: 'ana', offset: 3 }]
})

await sock.sendMessage(jid, { mentionAll: 'Heads up' })
```

### Media

Images, videos, and audio accept a `Buffer`, local file path, or URL.

```js
await sock.sendMessage(jid, { image: './photo.jpg' })
await sock.sendMessage(jid, { image: './photo.jpg', viewOnce: true })
await sock.sendMessage(jid, { video: './video.mp4' })
await sock.sendMessage(jid, { audio: './voice.m4a' })
```

### Other message types

```js
await sock.sendMessage(jid, { sticker: stickerId })
await sock.sendMessage(jid, { gif: gifId })
await sock.sendMessage(jid, { gifUrl: 'https://.../file.gif' })
await sock.sendMessage(jid, { music: audioId })
await sock.sendMessage(jid, { reel: reelUrl, caption: 'Look' })
await sock.sendMessage(jid, { react: { text: '🔥', key: m.key } })
await sock.sendMessage(jid, { askMetaAI: 'Give me an idea' })
```

> [!IMPORTANT]
> Instagram may reject view-once messages. If this happens, the image may be sent as a regular photo instead. Test this behavior before sending sensitive content.

## Available features

| Namespace | Methods |
| --- | --- |
| `sock.chats` | `inbox`, `messages`, `detail`, `users`, `markRead` |
| `sock.groups` | `rename`, `members` |
| `sock.users` | `me`, `idFromUsername`, `search`, `follow`, `followers`, `posts` |
| `sock.posts` | `feed`, `reels`, `get`, `idFromUrl`, `like`, `comment` |
| `sock.stories` | `tray`, `items`, `like`, `unlike`, `markSeen` |
| `sock.notes` | `list`, `create`, `delete`, `searchMusic` |
| `sock.search` | `music`, `trendingMusic`, `stickers`, `gifs` |
| `sock.notifications` | `list`, `unread` |

### Example

```js
const me = await sock.users.me()
const posts = await sock.users.posts('instagram', { first: 5 })

await sock.notes.create('Hello')
```

## Client and shutdown

The underlying client is available through `sock.client`.

Close the connection while keeping the saved session:

```js
sock.end()
```

Disconnect and remove the session:

```js
sock.logout()
```

There is no built-in plugin or command system. Build your own logic on top of `messages.upsert`.

## License

Released under the **MIT License**.

---

<p align="center">
  <sub>ig-socket · Instagram Web DMs for Node.js</sub><br>
  <sub>Built for developers who prefer working close to the socket.</sub>
</p>
