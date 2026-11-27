#!/bin/sh
cd /home/claude/wotr && rm -rf app/src && mkdir -p app/src && cp src/*.js app/src/ && sed -i "s#'../data/characters.json'#'./characters.js'#" app/src/engine4.js && rm -rf app/units && mkdir -p app/units && cp assets/units/*.png app/units/ && rm -rf app/cards && mkdir -p app/cards && cp assets/cards3d/*.jpg app/cards/ && echo built
