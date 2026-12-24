# Slice & Squeeze

A fruit game you play by swinging your phone.

1. Open the game on a computer.
2. Scan the code on the screen with your phone's camera.
3. Swing the phone like a knife. Slice what the order asks for to win time, and don't touch the urchins.

Phone and computer need to be on the same Wi-Fi. No phone at hand? It also plays with a mouse, or with a finger on the phone's own screen.

## How it works

Four files, no build step and no server of its own:

- `index.html`: the game, for the computer. All fruit is drawn in code, and all sounds are generated.
- `phone.html`: the knife. It turns the phone's movement into a place on the screen.
- `wall.js`: paints the tiled wall behind both.
- `link.js`: connects the two, from browser to browser (WebRTC). The free [PeerJS](https://peerjs.com) service only introduces them to each other.

Browsers only share a phone's movement with secure (https) pages, so the site has to be served that way.

Also used: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) for the code on the screen, and the fonts Yellowtail, League Spartan and Kaushan Script from Google Fonts.
