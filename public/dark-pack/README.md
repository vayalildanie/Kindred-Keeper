# Dark Pack logo (not MIT)

`dark-pack-logo.webp` is the official Dark Pack logo (`DarkPack_Logo2.png`, red ring) from Paradox Interactive's
**WoD-Logos-and-Symbols** asset pack, only resized to 240 px. It is not altered. The Dark Pack Agreement asks fan
works to show this logo next to the copyright notice; it remains Paradox's trademark and is not covered by the
repository's MIT licence.

Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with
permission. All rights reserved. For more information please visit worldofdarkness.com.

Remake it from the pack (kept, git-ignored, in `assets/dark-pack/wod-pack/`):
`node -e "require('sharp')('assets/dark-pack/darkpack-logo/DarkPack_Logo2.png').resize(240).webp({quality:88,alphaQuality:100}).toFile('public/dark-pack/dark-pack-logo.webp')"`
