```{=html}
<p align="center">
```
`<img src="banner.svg" alt="ig-socket" width="100%">`{=html}
```{=html}
</p>
```
```{=html}
<h1 align="center">
```
ig-socket
```{=html}
</h1>
```
```{=html}
<p align="center">
```
`<strong>`{=html}Mensajes directos de Instagram Web para
Node.js`</strong>`{=html}`<br>`{=html} Una API al estilo Baileys para
interactuar con Instagram.
```{=html}
</p>
```
```{=html}
<p align="center">
```
`<img src="https://img.shields.io/badge/Node.js-18%2B-111111?style=for-the-badge&logo=nodedotjs&logoColor=ff1744" alt="Node.js 18+">`{=html}
`<img src="https://img.shields.io/badge/JavaScript-111111?style=for-the-badge&logo=javascript&logoColor=ff1744" alt="JavaScript">`{=html}
`<img src="https://img.shields.io/badge/Licencia-MIT-111111?style=for-the-badge&logo=opensourceinitiative&logoColor=ff1744" alt="Licencia MIT">`{=html}
```{=html}
</p>
```
```{=html}
<p align="center">
```
`<a href="README.md">`{=html}English`</a>`{=html} ·
`<a href="README.es.md">`{=html}Español`</a>`{=html}
```{=html}
</p>
```

------------------------------------------------------------------------

> \[!CAUTION\] **Proyecto no oficial.** No está afiliado a Instagram ni
> a Meta. Automatizar cuentas puede incumplir las condiciones de
> Instagram y provocar restricciones o la suspensión de la cuenta.
> Utiliza una cuenta de prueba y evita el spam.

## Contenido

-   [Instalación](#instalación)
-   [Inicio rápido](#inicio-rápido)
-   [Conexión](#conexión)
-   [Anti-ban](#anti-ban-v05)
-   [Autenticación y sesiones](#autenticación-y-sesiones)
-   [Eventos](#eventos)
-   [Estructura de los mensajes](#estructura-de-los-mensajes)
-   [Envío de mensajes](#envío-de-mensajes)
-   [Funciones disponibles](#funciones-disponibles)
-   [Licencia](#licencia)

## Instalación

Requiere **Node.js 18 o superior**.

``` bash
npm install
```

Para ejecutar el ejemplo:

``` bash
IG_USER=tu_usuario node examples/bot.js
# lo mejor: importar las cookies del navegador donde YA estás logueado
IG_USER=tu_usuario IG_COOKIE_FILE=./starlight-cookies.json node examples/bot.js
# solo como último recurso:
IG_USER=tu_usuario IG_PASS=tu_contraseña node examples/bot.js
```

La contraseña solo es necesaria durante el primer inicio de sesión.
Después de guardar la sesión, los arranques siguientes NUNCA repiten el
login por contraseña.

## Inicio rápido

``` js
const { makeIGSocket, useMultiUserAuthState } = require('ig-socket')

const sock = makeIGSocket({
  auth: useMultiUserAuthState('./auth_info', 'tu_usuario'),
  // recomendado: cookies exportadas de tu navegador ya logueado
  cookieFile: './starlight-cookies.json',
  // solo como último recurso — lee "Anti-ban" más abajo:
  // credentials: { username: 'tu_usuario', password: process.env.IG_PASS },
  logger: console
})

sock.ev.on('messages.upsert', async ({ messages }) => {
  for (const m of messages) {
    if (m.text === 'ping') {
      await sock.sendMessage(m.from, {
        text: 'pong'
      }, { quoted: m })
    }
  }
})

sock.connect().catch(console.error)
```

## Conexión

`connect()` resuelve la autenticación en ESTE orden (el mismo orden seguro
con el que el bot de referencia llevaba meses sin baneos):

1.  Sesión guardada por el auth-state (`creds.key`)
2.  El objeto `cookies`, si lo pasaste
3.  El export JSON `cookieFile` (cookies del navegador)
4.  SOLO si no hay nada de lo anterior: login por contraseña — con el
    guard anti-ban

### Cookies del navegador

``` js
makeIGSocket({
  auth,
  cookies: {
    sessionid: '...',
    ds_user_id: '...',
    csrftoken: '...'
  }
})
```

O apunta a un export JSON de tu navegador (extensiones tipo
cookie-editor, exports starlight, etc.):

``` js
makeIGSocket({ auth, cookieFile: './cookies.json' })
```

Con `autoFindCookieFile: true` el socket además busca el `*.json` más
reciente cuyo nombre contenga `cookies`, `starlight` o `session` junto
al proyecto y lo importa solo.

### Usuario y contraseña

``` js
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

El inicio de sesión con contraseña puede activar un CAPTCHA o una
verificación adicional. Si ocurre, normalmente es preferible utilizar
las cookies del navegador.

## Anti-ban (v0.5)

La capa de protocolo de esta lib es idéntica a la del bot de referencia
que llevó meses sin un solo baneo: mismas cabeceras, mismo espaciado de
envíos (550 ms por chat), mismo sondeo de inbox de 10 s con latido con
jitter, mismo backoff ante rate-limit. Lo que banea cuentas casi nunca
es el protocolo: es el **flujo de login**, y eso es lo que v0.5 corrige:

1.  **Nunca login por contraseña si existe una sesión.** `connect()`
    reutiliza siempre la sesión guardada o las cookies del navegador
    importadas. El login por contraseña hecho por script desde Node es
    el disparador nº1 del CAPTCHA anti-automatización
    (`AuthPlatformAntiScriptingException`) y de los checkpoints.
2.  **Guard de logins (persistente).** Cada login por contraseña queda
    registrado en `<authFolder>/login-guard.json`:
    -   Tras cualquier login fallido: cooldown de 30 minutos.
    -   Si Instagram pidió el CAPTCHA anti-automatización o bloqueó el
        login: cooldown de 6 horas.
    -   Máximo 3 logins por contraseña al día.
    -   Con el cooldown activo, `connect()` se niega a loguear y te dice
        cuánto esperar.
3.  **Cero reintentos automáticos.** Si la sesión muere, el socket NO
    vuelve a loguearse solo (`autoReconnect: false` por defecto;
    `sock.reconnect()` tampoco: solo reutiliza sesiones guardadas y
    jamás repite login por contraseña). Reintentar un login marcado por
    Instagram agrava el bloqueo de la IP/cuenta.
4.  **Uso recomendado:** corre el bot en la misma máquina/IP que usas
    normalmente, importa las cookies de TU propio navegador (no las de
    otra persona) y deja el login por contraseña solo como último
    recurso.

Para desactivar por completo el login por contraseña (lo más seguro):

``` js
makeIGSocket({ auth, cookieFile: './cookies.json', allowPasswordLogin: false })
```

### Opciones de configuración

  -----------------------------------------------------------------------
  Opción                  Predeterminado          Descripción
  ----------------------- ----------------------- -----------------------
  `auth`                  Obligatorio             Configuración donde se
                                                  almacena la sesión

  `cookies`               ---                     Cookies para la primera
                                                  autenticación

  `cookieFile`            ---                     Ruta a un export de
                                                  cookies del navegador
                                                  (JSON con `sessionid`)

  `autoFindCookieFile`    `false`                 Importar solo el export
                                                  más reciente
                                                  (`*cookies*|*starlight*|*session*.json`)

  `credentials`           ---                     Usuario y contraseña
                                                  (último recurso)

  `allowPasswordLogin`    `true`                  `false` = este socket
                                                  jamás hace login por
                                                  contraseña

  `autoReconnect`         `false`                 Permitir reconexión; aun
                                                  así nunca re-loguea por
                                                  contraseña

  `loginGuard`            ---                     `{ cooldownMs,
                                                  maxPerDay }` para ajustar
                                                  el guard de logins

  `logger`                ---                     Objeto de registro que
                                                  incluya `warn()`

  `followBack`            `false`                 Seguir automáticamente
                                                  a los nuevos seguidores

  `markOwnMessages`       `false`                 Emitir también los
                                                  mensajes enviados por
                                                  tu cuenta

  `clientOptions`         ---                     Opciones del cliente:
                                                  `userAgent`,
                                                  `timeoutMs`, `retries`
  -----------------------------------------------------------------------

## Autenticación y sesiones

Cada cuenta guarda su sesión en una carpeta independiente.

``` text
auth_info/
├── usuario_uno/
│   └── creds.key
└── usuario_dos/
    └── creds.key
```

El archivo `creds.key` contiene los datos de autenticación en formato
JSON.

``` json
{
  "username": "usuario_uno",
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

`cookies` conserva los valores originales recibidos de Instagram.
`decoded` contiene esos mismos valores después de decodificarlos
mediante URL.

> \[!WARNING\] **Mantén tus sesiones privadas.** `creds.key` no está
> cifrado y permite acceder a la cuenta. No lo subas a GitHub, no lo
> compartas ni lo incluyas en archivos públicos.

### Métodos de almacenamiento

  -----------------------------------------------------------------------------
  Método                                    Ubicación
  ----------------------------------------- -----------------------------------
  `useMultiUserAuthState(root, username)`   `<root>/<username>/creds.key`

  `useFileAuthState(folder)`                `<folder>/creds.key`

  Almacenamiento personalizado              Tu propia implementación de
                                            `{ load, save, clear }`
  -----------------------------------------------------------------------------

Los archivos antiguos `creds.json` se migran a `creds.key` durante el
siguiente guardado.

### Varias cuentas

Puedes ejecutar varias cuentas autenticadas dentro del mismo proceso:

``` js
for (const user of ['usuario_uno', 'usuario_dos']) {
  const sock = makeIGSocket({
    auth: useMultiUserAuthState('./auth_info', user)
  })

  await sock.connect()
}
```

Cada cuenta necesita una sesión existente, cookies o credenciales de
inicio de sesión.

## Eventos

El socket expone un emisor de eventos mediante `sock.ev`.

  ---------------------------------------------------------------------------------------------------------------
  Evento                              Contenido
  ----------------------------------- ---------------------------------------------------------------------------
  `connection.update`                 `{ connection: 'connecting' \| 'open' \| 'close', user, lastDisconnect }`

  `messages.upsert`                   `{ type: 'notify', messages }`

  `creds.update`                      Se emite después de guardar los cambios de sesión

  `connection.error`                  `InstagramError`

  `connection.ratelimit`              Información sobre límites de solicitudes

  `call`                              Notificación de llamada entrante
  ---------------------------------------------------------------------------------------------------------------

Los estados de conexión son `connecting`, `open` y `close`. El guardado
de la sesión se realiza automáticamente.

## Estructura de los mensajes

  Propiedad      Descripción
  -------------- --------------------------------------------------
  `m.from`       Identificador del chat al que responder
  `m.sender`     `{ userId, username, fullName }`
  `m.key`        `{ remoteJid, id, fromMe, participant }`
  `m.message`    Contenido original del mensaje
  `m.type`       Tipo de mensaje
  `m.text`       Texto extraído
  `m.mediaUrl`   URL del contenido multimedia, si está disponible

Para obtener el tipo de contenido:

``` js
const { proto } = require('ig-socket')
const type = proto.getContentType(m.message)
```

Puede devolver valores como `conversation`, `imageMessage` y otros tipos
compatibles.

## Envío de mensajes

El método `sendMessage()` permite enviar texto, respuestas, menciones,
archivos multimedia, reacciones y otros contenidos.

### Texto

``` js
const jid = m.from

await sock.sendMessage(jid, { text: 'Hola' })
await sock.sendMessage(jid, { text: 'Respuesta' }, { quoted: m })
```

### Menciones

``` js
await sock.sendMessage(jid, {
  text: 'Hola @ana',
  mentions: [{ username: 'ana', offset: 3 }]
})

await sock.sendMessage(jid, {
  mentionAll: 'Aviso para todos'
})
```

### Archivos multimedia

Las imágenes, los vídeos y el audio aceptan un `Buffer`, una ruta local
o una URL.

``` js
await sock.sendMessage(jid, { image: './foto.jpg' })
await sock.sendMessage(jid, { image: './foto.jpg', viewOnce: true })
await sock.sendMessage(jid, { video: './video.mp4' })
await sock.sendMessage(jid, { audio: './audio.m4a' })
```

### Otros tipos de mensajes

``` js
await sock.sendMessage(jid, { sticker: stickerId })
await sock.sendMessage(jid, { gif: gifId })
await sock.sendMessage(jid, { gifUrl: 'https://.../archivo.gif' })
await sock.sendMessage(jid, { music: audioId })
await sock.sendMessage(jid, { reel: reelUrl, caption: 'Mira esto' })

await sock.sendMessage(jid, {
  react: { text: '🔥', key: m.key }
})

await sock.sendMessage(jid, {
  askMetaAI: 'Dame una idea'
})
```

> \[!IMPORTANT\] Instagram puede rechazar los mensajes de visualización
> única. En ese caso, la imagen podría enviarse como una foto normal.
> Comprueba este comportamiento antes de enviar contenido sensible.

## Funciones disponibles

Las funciones están organizadas en distintos espacios de nombres.

  -----------------------------------------------------------------------
  Espacio                             Métodos
  ----------------------------------- -----------------------------------
  `sock.chats`                        `inbox`, `messages`, `detail`,
                                      `users`, `markRead`

  `sock.groups`                       `rename`, `members`

  `sock.users`                        `me`, `idFromUsername`, `search`,
                                      `follow`, `followers`, `posts`

  `sock.posts`                        `feed`, `reels`, `get`,
                                      `idFromUrl`, `like`, `comment`

  `sock.stories`                      `tray`, `items`, `like`, `unlike`,
                                      `markSeen`

  `sock.notes`                        `list`, `create`, `delete`,
                                      `searchMusic`

  `sock.search`                       `music`, `trendingMusic`,
                                      `stickers`, `gifs`

  `sock.notifications`                `list`, `unread`
  -----------------------------------------------------------------------

### Ejemplo

``` js
const me = await sock.users.me()
const posts = await sock.users.posts('instagram', { first: 5 })

await sock.notes.create('Hola')
```

## Cliente y cierre de conexión

El cliente de bajo nivel está disponible mediante `sock.client`.

Para cerrar la conexión y conservar la sesión:

``` js
sock.end()
```

Para desconectarte y eliminar la sesión:

``` js
sock.logout()
```

El proyecto no incluye un sistema de plugins ni comandos. Puedes
implementar tu propia lógica a partir del evento `messages.upsert`.

## Licencia

Publicado bajo la **Licencia MIT**. Consulta el archivo
[LICENSE](LICENSE) para ver los detalles.

------------------------------------------------------------------------

```{=html}
<p align="center">
```
`<sub>`{=html}ig-socket · Mensajes directos de Instagram Web para
Node.js`</sub>`{=html}`<br>`{=html} `<sub>`{=html}Hecho para
desarrolladores que prefieren trabajar directamente con el
socket.`</sub>`{=html}
```{=html}
</p>
```
