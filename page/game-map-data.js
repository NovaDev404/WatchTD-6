// Generated from map.json. Do not edit by hand.
export default {
  "settings": {
    "startingMoney": 650,
    "startingLives": 150,
    "baseBalloonSpeed": 29,
    "spawnInterval": 0.82,
    "maxBalloonViews": 20,
    "dartProjectileSpeed": 390,
    "tackProjectileSpeed": 330,
    "balloonHitRadius": 7,
    "tackHitRadius": 15,
    "maxTowers": 20,
    "projectilesPerTower": 8,
    "rangeUnitPixels": 2.5,
    "mediumBloonSpeedMultiplier": 1.1,
    "btd6RedSpeedUnitsPerSecond": 25,
    "baseBalloonSpeedUnit": "source-map-pixels-per-second",
    "towerPlacementUnit": "source-map-pixels",
    "minimumTowerSpacing": 48
  },
  "balloons": {
    "red": {
      "name": "Red",
      "image": "balloon_red.png",
      "rbe": 1,
      "layerHealth": 1,
      "speedUnitsPerSecond": 25,
      "speedMultiplier": 1,
      "inside": null,
      "cashPerPop": 1,
      "cashForFullPop": 1,
      "leakDamage": 1,
      "sizeRadius": 8,
      "firstRound": 1,
      "immunities": [],
      "properties": {
        "camo": false,
        "regrow": false,
        "fortified": false
      }
    },
    "blue": {
      "name": "Blue",
      "image": "balloon_blue.png",
      "rbe": 2,
      "layerHealth": 1,
      "speedUnitsPerSecond": 35,
      "speedMultiplier": 1.4,
      "inside": "red",
      "cashPerPop": 1,
      "cashForFullPop": 2,
      "leakDamage": 2,
      "sizeRadius": 8,
      "firstRound": 3,
      "immunities": [],
      "properties": {
        "camo": false,
        "regrow": false,
        "fortified": false
      }
    },
    "green": {
      "name": "Green",
      "image": "balloon_green.png",
      "rbe": 3,
      "layerHealth": 1,
      "speedUnitsPerSecond": 45,
      "speedMultiplier": 1.8,
      "inside": "blue",
      "cashPerPop": 1,
      "cashForFullPop": 3,
      "leakDamage": 3,
      "sizeRadius": 8,
      "firstRound": 6,
      "immunities": [],
      "properties": {
        "camo": false,
        "regrow": false,
        "fortified": false
      }
    },
    "yellow": {
      "name": "Yellow",
      "image": "balloon_yellow.png",
      "rbe": 4,
      "layerHealth": 1,
      "speedUnitsPerSecond": 80,
      "speedMultiplier": 3.2,
      "inside": "green",
      "cashPerPop": 1,
      "cashForFullPop": 4,
      "leakDamage": 4,
      "sizeRadius": 8,
      "firstRound": 11,
      "immunities": [],
      "properties": {
        "camo": false,
        "regrow": false,
        "fortified": false
      }
    },
    "pink": {
      "name": "Pink",
      "image": "balloon_pink.png",
      "rbe": 5,
      "layerHealth": 1,
      "speedUnitsPerSecond": 87.5,
      "speedMultiplier": 3.5,
      "inside": "yellow",
      "cashPerPop": 1,
      "cashForFullPop": 5,
      "leakDamage": 5,
      "sizeRadius": 8,
      "firstRound": 15,
      "immunities": [],
      "properties": {
        "camo": false,
        "regrow": false,
        "fortified": false
      }
    }
  },
  "waves": [
    {
      "round": 1,
      "spawnInterval": 0.8755,
      "speedMultiplier": 1,
      "sendTimeSeconds": 17.51,
      "totalBloons": 20,
      "rbe": 20,
      "cashFromPops": 20,
      "endOfRoundBonus": 101,
      "totalCashIfAllPopped": 121,
      "reward": 101,
      "spawns": [
        {
          "type": "red",
          "count": 20,
          "startTimeSeconds": 0,
          "durationSeconds": 17.51,
          "rbe": 20
        }
      ]
    },
    {
      "round": 2,
      "spawnInterval": 0.54286,
      "speedMultiplier": 1,
      "sendTimeSeconds": 19,
      "totalBloons": 35,
      "rbe": 35,
      "cashFromPops": 35,
      "endOfRoundBonus": 102,
      "totalCashIfAllPopped": 137,
      "reward": 102,
      "spawns": [
        {
          "type": "red",
          "count": 35,
          "startTimeSeconds": 0,
          "durationSeconds": 19,
          "rbe": 35
        }
      ]
    },
    {
      "round": 3,
      "spawnInterval": 0.557,
      "speedMultiplier": 1,
      "sendTimeSeconds": 16.71,
      "totalBloons": 30,
      "rbe": 35,
      "cashFromPops": 35,
      "endOfRoundBonus": 103,
      "totalCashIfAllPopped": 138,
      "reward": 103,
      "spawns": [
        {
          "type": "red",
          "count": 10,
          "startTimeSeconds": 0,
          "durationSeconds": 5.1,
          "rbe": 10
        },
        {
          "type": "blue",
          "count": 5,
          "startTimeSeconds": 5.7,
          "durationSeconds": 2.248,
          "rbe": 10
        },
        {
          "type": "red",
          "count": 15,
          "startTimeSeconds": 9.71,
          "durationSeconds": 7,
          "rbe": 15
        }
      ]
    },
    {
      "round": 4,
      "spawnInterval": 0.3266,
      "speedMultiplier": 1,
      "sendTimeSeconds": 17.31,
      "totalBloons": 53,
      "rbe": 71,
      "cashFromPops": 71,
      "endOfRoundBonus": 104,
      "totalCashIfAllPopped": 175,
      "reward": 104,
      "spawns": [
        {
          "type": "red",
          "count": 25,
          "startTimeSeconds": 0,
          "durationSeconds": 12,
          "rbe": 25
        },
        {
          "type": "blue",
          "count": 18,
          "startTimeSeconds": 7.9,
          "durationSeconds": 2.5,
          "rbe": 36
        },
        {
          "type": "red",
          "count": 10,
          "startTimeSeconds": 14.51,
          "durationSeconds": 2.8,
          "rbe": 10
        }
      ]
    },
    {
      "round": 5,
      "spawnInterval": 0.51563,
      "speedMultiplier": 1,
      "sendTimeSeconds": 16.5,
      "totalBloons": 32,
      "rbe": 59,
      "cashFromPops": 59,
      "endOfRoundBonus": 105,
      "totalCashIfAllPopped": 164,
      "reward": 105,
      "spawns": [
        {
          "type": "blue",
          "count": 12,
          "startTimeSeconds": 0,
          "durationSeconds": 5.139,
          "rbe": 24
        },
        {
          "type": "red",
          "count": 5,
          "startTimeSeconds": 5.7,
          "durationSeconds": 2.284,
          "rbe": 5
        },
        {
          "type": "blue",
          "count": 15,
          "startTimeSeconds": 8.6,
          "durationSeconds": 7.9,
          "rbe": 30
        }
      ]
    },
    {
      "round": 6,
      "spawnInterval": 0.55,
      "speedMultiplier": 1,
      "sendTimeSeconds": 18.7,
      "totalBloons": 34,
      "rbe": 57,
      "cashFromPops": 57,
      "endOfRoundBonus": 106,
      "totalCashIfAllPopped": 163,
      "reward": 106,
      "spawns": [
        {
          "type": "green",
          "count": 4,
          "startTimeSeconds": 0,
          "durationSeconds": 1.71,
          "rbe": 12
        },
        {
          "type": "red",
          "count": 15,
          "startTimeSeconds": 5.33,
          "durationSeconds": 5,
          "rbe": 15
        },
        {
          "type": "blue",
          "count": 15,
          "startTimeSeconds": 10.8,
          "durationSeconds": 7.9,
          "rbe": 30
        }
      ]
    },
    {
      "round": 7,
      "spawnInterval": 0.59556,
      "speedMultiplier": 1,
      "sendTimeSeconds": 26.8,
      "totalBloons": 45,
      "rbe": 75,
      "cashFromPops": 75,
      "endOfRoundBonus": 107,
      "totalCashIfAllPopped": 182,
      "reward": 107,
      "spawns": [
        {
          "type": "blue",
          "count": 10,
          "startTimeSeconds": 0,
          "durationSeconds": 5.139,
          "rbe": 20
        },
        {
          "type": "green",
          "count": 5,
          "startTimeSeconds": 5.7,
          "durationSeconds": 4.95,
          "rbe": 15
        },
        {
          "type": "red",
          "count": 20,
          "startTimeSeconds": 11.81,
          "durationSeconds": 10.84,
          "rbe": 20
        },
        {
          "type": "blue",
          "count": 10,
          "startTimeSeconds": 22.81,
          "durationSeconds": 3.991,
          "rbe": 20
        }
      ]
    },
    {
      "round": 8,
      "spawnInterval": 0.65614,
      "speedMultiplier": 1,
      "sendTimeSeconds": 28.87,
      "totalBloons": 44,
      "rbe": 92,
      "cashFromPops": 92,
      "endOfRoundBonus": 108,
      "totalCashIfAllPopped": 200,
      "reward": 108,
      "spawns": [
        {
          "type": "blue",
          "count": 20,
          "startTimeSeconds": 0,
          "durationSeconds": 10.84,
          "rbe": 40
        },
        {
          "type": "green",
          "count": 2,
          "startTimeSeconds": 11.42,
          "durationSeconds": 0.57,
          "rbe": 6
        },
        {
          "type": "red",
          "count": 10,
          "startTimeSeconds": 14.03,
          "durationSeconds": 1.97,
          "rbe": 10
        },
        {
          "type": "green",
          "count": 12,
          "startTimeSeconds": 18.27,
          "durationSeconds": 10.6,
          "rbe": 36
        }
      ]
    },
    {
      "round": 9,
      "spawnInterval": 0.63167,
      "speedMultiplier": 1,
      "sendTimeSeconds": 18.95,
      "totalBloons": 30,
      "rbe": 90,
      "cashFromPops": 90,
      "endOfRoundBonus": 109,
      "totalCashIfAllPopped": 199,
      "reward": 109,
      "spawns": [
        {
          "type": "green",
          "count": 30,
          "startTimeSeconds": 0,
          "durationSeconds": 18.95,
          "rbe": 90
        }
      ]
    },
    {
      "round": 10,
      "spawnInterval": 0.47049,
      "speedMultiplier": 1,
      "sendTimeSeconds": 47.99,
      "totalBloons": 102,
      "rbe": 204,
      "cashFromPops": 204,
      "endOfRoundBonus": 110,
      "totalCashIfAllPopped": 314,
      "reward": 110,
      "spawns": [
        {
          "type": "blue",
          "count": 60,
          "startTimeSeconds": 0,
          "durationSeconds": 35,
          "rbe": 120
        },
        {
          "type": "blue",
          "count": 20,
          "startTimeSeconds": 35,
          "durationSeconds": 9,
          "rbe": 40
        },
        {
          "type": "blue",
          "count": 22,
          "startTimeSeconds": 44,
          "durationSeconds": 3.987,
          "rbe": 44
        }
      ]
    },
    {
      "round": 11,
      "spawnInterval": 0.54743,
      "speedMultiplier": 1,
      "sendTimeSeconds": 19.16,
      "totalBloons": 35,
      "rbe": 78,
      "cashFromPops": 78,
      "endOfRoundBonus": 111,
      "totalCashIfAllPopped": 189,
      "reward": 111,
      "spawns": [
        {
          "type": "yellow",
          "count": 3,
          "startTimeSeconds": 0,
          "durationSeconds": 1,
          "rbe": 12
        },
        {
          "type": "green",
          "count": 12,
          "startTimeSeconds": 4.47,
          "durationSeconds": 6.281,
          "rbe": 36
        },
        {
          "type": "blue",
          "count": 10,
          "startTimeSeconds": 10.87,
          "durationSeconds": 3.8,
          "rbe": 20
        },
        {
          "type": "red",
          "count": 10,
          "startTimeSeconds": 14.59,
          "durationSeconds": 4.57,
          "rbe": 10
        }
      ]
    },
    {
      "round": 12,
      "spawnInterval": 0.57967,
      "speedMultiplier": 1,
      "sendTimeSeconds": 17.39,
      "totalBloons": 30,
      "rbe": 80,
      "cashFromPops": 80,
      "endOfRoundBonus": 112,
      "totalCashIfAllPopped": 192,
      "reward": 112,
      "spawns": [
        {
          "type": "green",
          "count": 10,
          "startTimeSeconds": 0,
          "durationSeconds": 5.13,
          "rbe": 30
        },
        {
          "type": "blue",
          "count": 15,
          "startTimeSeconds": 5.7,
          "durationSeconds": 6.07,
          "rbe": 30
        },
        {
          "type": "yellow",
          "count": 5,
          "startTimeSeconds": 14.27,
          "durationSeconds": 3.117,
          "rbe": 20
        }
      ]
    },
    {
      "round": 13,
      "spawnInterval": 0.44123,
      "speedMultiplier": 1,
      "sendTimeSeconds": 32.21,
      "totalBloons": 73,
      "rbe": 169,
      "cashFromPops": 169,
      "endOfRoundBonus": 113,
      "totalCashIfAllPopped": 282,
      "reward": 113,
      "spawns": [
        {
          "type": "blue",
          "count": 50,
          "startTimeSeconds": 0,
          "durationSeconds": 30,
          "rbe": 100
        },
        {
          "type": "green",
          "count": 23,
          "startTimeSeconds": 2.21,
          "durationSeconds": 30,
          "rbe": 69
        }
      ]
    },
    {
      "round": 14,
      "spawnInterval": 0.32084,
      "speedMultiplier": 1,
      "sendTimeSeconds": 26.63,
      "totalBloons": 83,
      "rbe": 145,
      "cashFromPops": 145,
      "endOfRoundBonus": 114,
      "totalCashIfAllPopped": 259,
      "reward": 114,
      "spawns": [
        {
          "type": "red",
          "count": 18,
          "startTimeSeconds": 0,
          "durationSeconds": 9.707,
          "rbe": 18
        },
        {
          "type": "blue",
          "count": 5,
          "startTimeSeconds": 2.854,
          "durationSeconds": 1.117,
          "rbe": 10
        },
        {
          "type": "green",
          "count": 5,
          "startTimeSeconds": 5.71,
          "durationSeconds": 1.116,
          "rbe": 15
        },
        {
          "type": "yellow",
          "count": 4,
          "startTimeSeconds": 8.564,
          "durationSeconds": 0.95,
          "rbe": 16
        },
        {
          "type": "red",
          "count": 31,
          "startTimeSeconds": 9.5,
          "durationSeconds": 17.13,
          "rbe": 31
        },
        {
          "type": "blue",
          "count": 10,
          "startTimeSeconds": 15.96,
          "durationSeconds": 1.38,
          "rbe": 20
        },
        {
          "type": "green",
          "count": 5,
          "startTimeSeconds": 19.84,
          "durationSeconds": 1.387,
          "rbe": 15
        },
        {
          "type": "yellow",
          "count": 5,
          "startTimeSeconds": 23.71,
          "durationSeconds": 1.554,
          "rbe": 20
        }
      ]
    },
    {
      "round": 15,
      "spawnInterval": 0.40323,
      "speedMultiplier": 1,
      "sendTimeSeconds": 25,
      "totalBloons": 62,
      "rbe": 151,
      "cashFromPops": 151,
      "endOfRoundBonus": 115,
      "totalCashIfAllPopped": 266,
      "reward": 115,
      "spawns": [
        {
          "type": "red",
          "count": 20,
          "startTimeSeconds": 0,
          "durationSeconds": 25,
          "rbe": 20
        },
        {
          "type": "blue",
          "count": 15,
          "startTimeSeconds": 2.78,
          "durationSeconds": 20,
          "rbe": 30
        },
        {
          "type": "green",
          "count": 12,
          "startTimeSeconds": 5.68,
          "durationSeconds": 15,
          "rbe": 36
        },
        {
          "type": "yellow",
          "count": 10,
          "startTimeSeconds": 8.87,
          "durationSeconds": 12,
          "rbe": 40
        },
        {
          "type": "pink",
          "count": 5,
          "startTimeSeconds": 17.55,
          "durationSeconds": 3,
          "rbe": 25
        }
      ]
    },
    {
      "round": 16,
      "spawnInterval": 0.33375,
      "speedMultiplier": 1,
      "sendTimeSeconds": 16.02,
      "totalBloons": 48,
      "rbe": 152,
      "cashFromPops": 152,
      "endOfRoundBonus": 116,
      "totalCashIfAllPopped": 268,
      "reward": 116,
      "spawns": [
        {
          "type": "green",
          "count": 20,
          "startTimeSeconds": 0,
          "durationSeconds": 10.85,
          "rbe": 60
        },
        {
          "type": "green",
          "count": 20,
          "startTimeSeconds": 0.2,
          "durationSeconds": 10.85,
          "rbe": 60
        },
        {
          "type": "yellow",
          "count": 8,
          "startTimeSeconds": 14.59,
          "durationSeconds": 1.433,
          "rbe": 32
        }
      ]
    }
  ],
  "progression": {
    "endless": {
      "balloonCountMultiplier": 1.1,
      "speedIncreasePerWave": 0.04,
      "rewardIncreasePerWave": 15,
      "spawnIntervalDecrease": 0.01,
      "minimumSpawnInterval": 0.3
    }
  },
  "monkeys": {
    "dart": {
      "id": "dart",
      "name": "DART MONKEY",
      "short": "DART",
      "image": "dart_monkey.png",
      "projectile": "dart.png",
      "price": 200,
      "prices": {
        "easy": 170,
        "medium": 200,
        "hard": 215,
        "impoppable": 240
      },
      "rangeUnits": 32,
      "reload": 0.95,
      "attackRatePerSecond": 1.0526315789473684,
      "damage": 1,
      "pierce": 2,
      "shotsPerAttack": 1,
      "salvoCount": 1,
      "attackPattern": "single-target-dart",
      "damageType": "sharp",
      "canPopLead": false,
      "canPopFrozen": false,
      "canDetectCamo": false,
      "defaultTargeting": "first",
      "targetingModes": [
        "first",
        "last",
        "close",
        "strong"
      ],
      "placementSurface": "land",
      "btd6MinimumCentreSpacing": null,
      "projectileSpeed": 390,
      "projectileSpeedUnit": "source-map-pixels-per-second",
      "projectileSpeedIsWatchTDSpecific": true,
      "minTowerSpacing": 48,
      "placementUnits": "source-map-pixels",
      "spriteWidth": 54,
      "spriteHeight": 58,
      "launchOffsetX": 6,
      "launchOffsetY": -17,
      "projectileSpawnOffset": 0,
      "footprintRadiusUnits": 6,
      "footprintRadiusUnit": "btd6-footprint-units"
    },
    "tack": {
      "id": "tack",
      "name": "TACK SHOOTER",
      "short": "TACK",
      "image": "tack_shooter.png",
      "projectile": "tack.png",
      "price": 260,
      "prices": {
        "easy": 220,
        "medium": 260,
        "hard": 280,
        "impoppable": 310
      },
      "rangeUnits": 23,
      "reload": 1.12,
      "attackRatePerSecond": 0.8928571428571428,
      "damage": 1,
      "pierce": 1,
      "shotsPerAttack": 8,
      "salvoCount": 8,
      "attackPattern": "radial-eight-direction-volley",
      "spreadDegrees": 360,
      "damageType": "sharp",
      "canPopLead": false,
      "canPopFrozen": false,
      "canDetectCamo": false,
      "defaultTargeting": "first",
      "targetingModes": [
        "first",
        "last",
        "close",
        "strong"
      ],
      "placementSurface": "land",
      "btd6MinimumCentreSpacing": null,
      "projectileSpeed": 330,
      "projectileSpeedUnit": "source-map-pixels-per-second",
      "projectileSpeedIsWatchTDSpecific": true,
      "minTowerSpacing": 48,
      "placementUnits": "source-map-pixels",
      "spriteWidth": 54,
      "spriteHeight": 58,
      "launchOffsetX": 0,
      "launchOffsetY": 0,
      "projectileSpawnOffset": 14,
      "footprintRadiusUnits": 6,
      "footprintRadiusUnit": "btd6-footprint-units"
    }
  },
  "difficulty": {
    "selected": "medium",
    "modes": {
      "easy": {
        "startingCash": 650,
        "startingLives": 200,
        "monkeyPriceMultiplier": 0.85,
        "bloonSpeedMultiplier": 0.8,
        "sellBackRate": 0.7,
        "endOfRoundBonus": "100 + round"
      },
      "medium": {
        "startingCash": 650,
        "startingLives": 150,
        "monkeyPriceMultiplier": 1,
        "bloonSpeedMultiplier": 1.1,
        "sellBackRate": 0.7,
        "endOfRoundBonus": "100 + round"
      },
      "hard": {
        "startingCash": 650,
        "startingLives": 100,
        "monkeyPriceMultiplier": 1.08,
        "bloonSpeedMultiplier": 1.25,
        "sellBackRate": 0.7,
        "endOfRoundBonus": "100 + round"
      },
      "impoppable": {
        "startingCash": 650,
        "startingLives": 1,
        "monkeyPriceMultiplier": 1.21,
        "bloonSpeedMultiplier": 1.25,
        "sellBackRate": 0.7,
        "endOfRoundBonus": "100 + round"
      }
    }
  },
  "reference": {
    "game": "Bloons TD 6",
    "currentVersionChecked": "58.2",
    "roundSet": "standard",
    "selectedDifficulty": "medium",
    "dataNotes": [
      "Standard non-Alternate Bloons Rounds are recorded for rounds 1-16 only.",
      "Round and Bloon reference tables use the published BTD6 game-data snapshot; the v58.0 and v58.2 update notes were checked for later changes.",
      "BTD6 game stats and WatchTD source-map pixel simulation values are stored separately.",
      "The only tower definitions intentionally included are Dart Monkey and Tack Shooter."
    ],
    "sourceUrls": {
      "rounds": [
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-1/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-2/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-3/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-4/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-5/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-6/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-7/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-8/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-9/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-10/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-11/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-12/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-13/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-14/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-15/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/rounds/round-16/"
      ],
      "balloons": [
        "https://teemo.dev/game-design/bloons-td-6/wiki/bloons/red-bloon/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/bloons/blue-bloon/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/bloons/green-bloon/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/bloons/yellow-bloon/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/bloons/pink-bloon/"
      ],
      "towers": [
        "https://teemo.dev/game-design/bloons-td-6/wiki/towers/dart-monkey/",
        "https://teemo.dev/game-design/bloons-td-6/wiki/towers/tack-shooter/"
      ],
      "difficulty": "https://teemo.dev/game-design/bloons-td-6/wiki/modes/medium/",
      "latestUpdate": "https://store.steampowered.com/news/app/960090/view/687524138834722833",
      "latestPatch": "https://bloon.games/btd6-58-2-patch-notes/"
    }
  }
}
