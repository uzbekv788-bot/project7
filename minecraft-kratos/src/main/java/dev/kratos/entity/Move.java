package dev.kratos.entity;

import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;

/**
 * What he does with the blades, taken from the third game move by move, with its timing (a tick is a twentieth of a second).
 * <p>
 * A blade is at an angle to the side (degrees, to his right is positive), an angle up (beyond 90 it is over his head and
 * behind him), and so far out on its chain (0 in his hand, 1 at full reach; below 0 it stays in his fist, and the arm goes
 * that way: -0.5 with a bent elbow, -1 stretched out). The body has the lean, the twist of the
 * shoulders, the roll, the turn on the spot, the flip, how low the hips are, how high he is in the air, and for each foot how
 * far it is in front and how far off the ground, in sixteenths of a block. The server strikes along the very path one sees.
 */
public enum Move {
    NONE(1, 1, "0 0 0 0", "0 0 0 0", ""),

    // ---------------------------------------------------------------- the light ones: square
    /** Lunges and shoots the right blade straight ahead. */
    STAB(16, 10, "0 70 -14 .10; 2.5 48 -8 .16; 4 10 0 .55; 5.5 0 1 1.0; 7.5 1 2 1.06; 9.5 8 5 .92; 12 30 8 .45; 16 60 -6 .04",
            "0 -100 -20 0; 16 -110 -20 0",
            "0 28 6 0 0 0 4.5 0 -7 0 5 0; 2.5 24 48 4 0 0 4 0 -8 0 5 1.2; 5 36 -52 -4 0 0 6 0 -9 0 9 0; 8 38 -56 -4 0 0 6.4 0 -9.5 0 9 0; 12 32 -20 0 0 0 5 0 -8 0 8 0; 16 28 0 0 0 0 4.5 0 -7 0 6 0", s(3, 9, 1.0F)),
    /** The right blade high round his right side, then the left one low round his left. */
    WHIRL(16, 11, "0 -6 4 .85; 2 40 13 1.02; 4 112 14 1.02; 6 178 6 .80; 8 215 -6 .30; 11 240 -10 .05; 16 60 -6 0",
            "0 30 -30 .06; 2 34 -26 .22; 3.5 14 -20 .66; 5 -26 -17 1.0; 7 -100 -15 1.05; 9 -165 -8 .85; 11 -205 0 .35; 13 -225 -8 .05; 16 -110 -20 0",
            "0 34 -45 0 0 0 5 0 -8 0 8 0; 2 26 20 5 14 0 4.5 0 -7 0 7 0; 4.5 28 58 6 24 0 5.5 0 -6 1.0 6 0; 6.5 34 10 -5 0 0 6.5 0 -5 0 6 0; 9 32 -58 -6 -22 0 6 0 -6 0 5 1.0; 12 29 -26 0 -6 0 5 0 -7 0 5 0; 16 28 0 0 0 0 4.5 0 -7 0 6 0", s(1, 6, 1.0F), s(6, 11, 1.0F)),
    /** The right blade up from the ground, over his head and down behind him. */
    WHEEL(15, 9, "0 35 -52 .20; 1.5 20 -48 .75; 3 12 -22 1.05; 4.5 8 42 1.10; 6 6 104 1.08; 8 6 168 .85; 10 10 205 .40; 12 30 215 .08; 15 60 -6 0",
            "0 -100 -20 0; 15 -110 -20 0",
            "0 42 30 4 0 0 7 0 -6 0 5 0; 3 30 -18 0 0 0 4.5 0 -7 0 7 0; 5.5 -4 -34 -4 0 0 1.2 0 -8 1.0 6 0; 8 -13 -26 -3 0 0 0.8 0 -8 1.6 6 0; 11 14 -8 0 0 0 3.2 0 -7 0 6 0; 15 28 0 0 0 0 4.5 0 -7 0 6 0", launch(2, 7, 0.9F)),
    /** Once round himself with one blade at the height of his hips. */
    RING(16, 11, "0 80 -8 .12; 2 40 -6 .72; 4 -44 -5 1.03; 6 -140 -4 1.05; 8 -236 -6 1.0; 10 -312 -8 .70; 12 -350 -10 .25; 14 -340 -8 .04; 16 -300 -6 0",
            "0 -100 -20 0; 16 -110 -20 0",
            "0 24 42 0 0 0 4 0 -6 0 5 0; 2.5 20 22 0 -34 0 4.4 0 -5 .8 5 0; 5 17 6 3 -160 0 4 0 -4 1.4 4 0; 7.5 18 0 3 -286 0 4.2 0 -4 0 4 1.2; 10 24 -8 0 -352 0 4.8 0 -6 0 5 0; 12 27 0 0 -360 0 4.6 0 -7 0 6 0; 16 28 0 0 -360 0 4.5 0 -7 0 6 0", s(2, 6, 1.0F), s(7, 10, 0.6F)),
    /** Up with the right, up with the left: two wheels of fire. */
    WHEELS(20, 14, "0 35 -52 .18; 1.5 22 -46 .75; 3 14 -18 1.05; 4.5 10 48 1.10; 6 8 112 1.05; 8 10 175 .75; 10 20 205 .25; 12 40 180 .06; 20 60 -6 0",
            "0 -60 -40 .04; 5 -34 -52 .20; 6.5 -22 -46 .78; 8 -14 -18 1.05; 9.5 -10 48 1.10; 11 -8 112 1.05; 13 -10 175 .75; 15 -20 205 .25; 17 -60 160 .05; 20 -110 -20 0",
            "0 40 36 4 0 0 6.5 0 -6 0 5 0; 3 24 -20 0 0 0 3.6 0 -7 0 7 0; 5 2 -36 -4 0 0 1.4 0 -7 1.0 6 0; 6.5 26 -44 -4 0 0 5 0 -6 0 6 0; 8.5 18 18 2 0 0 3.2 0 -7 0 7 0; 10.5 -9 36 4 0 0 .8 0 -7 0 6 1.0; 13 -10 26 3 0 0 .8 0 -8 0 6 1.2; 16 16 8 0 0 0 3.4 0 -7 0 6 0; 20 28 0 0 0 0 4.5 0 -7 0 6 0", launch(2, 7, 0.9F), s(7, 12, 1.0F)),
    /** Low on the ground, both blades out, one and a half times round. */
    RINGS(24, 15, "0 100 -10 .10; 2 84 -8 .55; 4 20 -10 1.0; 6 -86 -9 1.08; 8 -196 -7 1.10; 10 -306 -9 1.08; 12 -402 -9 .95; 14 -462 -10 .50; 16 -486 -8 .12; 18 -480 -6 .02; 24 -300 -6 0",
            "0 -80 -6 .10; 2 -96 -4 .55; 4 -160 -3 1.0; 6 -266 -4 1.08; 8 -376 -6 1.10; 10 -486 -4 1.08; 12 -582 -5 .95; 14 -642 -6 .50; 16 -666 -8 .12; 18 -650 -12 .02; 24 -470 -20 0",
            "0 30 20 0 0 0 5 0 -6 0 5 0; 3 40 6 0 -46 0 9 0 -4 0 4 0; 6 36 0 0 -224 0 9.6 0 -4 1.0 4 0; 9 34 0 0 -444 0 9.4 0 -4 0 4 1.0; 12 38 0 0 -636 0 8.8 0 -6 .6 5 0; 15 36 -4 0 -720 0 6.6 0 -7 0 6 0; 18 30 0 0 -720 0 5 0 -7 0 6 0; 24 28 0 0 -720 0 4.5 0 -7 0 6 0", push(3, 7, 1.1F), push(8, 13, 1.1F)),

    // ---------------------------------------------------------------- the heavy ones: triangle
    /** The Plume of Prometheus. He bends back like a bow, and both blades come down far in front of him. */
    PLUME(42, 32, "0 48 -16 .08; 3 76 14 .20; 6 84 70 .26; 9 46 132 .42; 12 28 160 .66; 14 20 158 .90; 15.5 13 116 1.05; 17 9 48 1.10; 18.5 7 -13 1.12; 22 6 -14 1.10; 28 7 -14 1.02; 31 14 -14 .66; 34 30 -12 .22; 37 50 -8 .04; 42 60 -6 0", null,
            "0 32 10 0 0 0 5 0 -7 0 6 0; 4 42 0 0 0 0 7 0 -6 0 5 0; 8 4 0 0 0 0 2 0 -7 0 6 0; 12 -30 0 0 0 0 1.2 0 -9 0 6 1.6; 14.5 -34 0 0 0 0 .6 0 -9 .4 6 3.4; 17 26 0 0 0 0 4.6 0 -9 0 10 1.2; 18.5 60 0 0 0 0 8.4 0 -10 0 11 0; 21 66 0 0 0 0 9.6 0 -10 0 11 0; 28 58 0 0 0 0 8.4 0 -10 0 11 0; 33 40 0 0 0 0 6 0 -9 0 9 0; 42 28 0 0 0 0 4.5 0 -7 0 6 0", slam(15, 19, 1.4F, 19)),
    /** One blade twirls over his head and comes down like a hammer. */
    HAMMER(24, 15, "0 50 -10 .08; 2 62 52 .22; 4 -20 82 .26; 5.5 70 120 .34; 7 30 158 .62; 8.5 17 146 .95; 10 10 88 1.10; 11.2 6 22 1.12; 12.2 4 -13 1.12; 14 2 -14 1.08; 16 -14 -12 .80; 18 -40 -6 .36; 20 -20 -4 .08; 24 60 -6 0",
            "0 -100 -20 0; 24 -110 -20 0",
            "0 28 14 0 0 0 4.5 0 -7 0 6 0; 3 16 44 4 0 0 2.6 0 -7 0 5 0; 7 -16 52 8 0 0 1.2 0 -8 0 6 2.2; 9.5 4 24 4 0 0 2 0 -8 0 8 1.8; 12 46 -38 -5 0 0 7 0 -9 0 9 0; 14 50 -46 -5 0 0 7.4 0 -9 0 9 0; 18 36 -18 0 0 0 5.4 0 -8 0 8 0; 24 28 0 0 0 0 4.5 0 -7 0 6 0", slam(9, 13, 1.25F, 12)),
    /** The other one right after it. */
    HAMMER_LEFT(24, 15, "0 60 -8 .10; 24 60 -6 0",
            "0 -50 -10 .08; 2 -62 52 .22; 4 20 82 .26; 5.5 -70 120 .34; 7 -30 158 .62; 8.5 -17 146 .95; 10 -10 88 1.10; 11.2 -6 22 1.12; 12.2 -4 -13 1.12; 14 -2 -14 1.08; 16 14 -12 .80; 18 40 -6 .36; 20 20 -4 .08; 24 -110 -20 0",
            "0 34 -34 0 0 0 5 0 -8 0 8 0; 3 16 -44 -4 0 0 2.6 0 -4 0 5 0; 7 -16 -52 -8 0 0 1.2 0 2 2.2 -2 0; 9.5 4 -24 -4 0 0 2 0 6 1.8 -6 0; 12 46 38 5 0 0 7 0 9 0 -9 0; 14 50 46 5 0 0 7.4 0 9 0 -9 0; 18 36 18 0 0 0 5.4 0 6 0 -8 0; 21 30 6 0 0 0 4.8 0 -1 1.4 0 0; 24 28 0 0 0 0 4.5 0 -7 0 6 0", slam(9, 13, 1.25F, 12)),
    /** Leaps, both blades make a full wheel, and he brings the sky down with him. */
    SKYFALL(44, 34, "0 40 -44 .10; 2 24 -40 .60; 4 15 6 1.02; 6 11 76 1.10; 8.5 9 146 1.06; 11 9 176 .96; 13 9 168 1.0; 15 9 120 1.10; 16.5 8 52 1.12; 18 6 -13 1.14; 22 6 -14 1.10; 29 7 -14 1.02; 32 14 -14 .62; 35 30 -12 .20; 38 50 -8 .04; 44 60 -6 0", null,
            "0 40 0 0 0 0 7.5 0 -6 0 5 0; 3 22 0 0 0 0 2.4 2 -5 0 4 0; 6 -10 0 0 0 0 1 11 -5 5 1 3.5; 9.5 -34 0 0 0 0 1.4 17 -7 7 1 6; 13 -36 0 0 0 0 1.6 16 -7 7 3 6; 16 20 0 0 0 0 4 7 -8 2 8 3; 18 62 0 0 0 0 9 0 -10 0 11 0; 21 68 0 0 0 0 10.4 0 -10 0 11 0; 29 60 0 0 0 0 8.8 0 -10 0 11 0; 34 42 0 0 0 0 6.2 0 -9 0 9 0; 44 28 0 0 0 0 4.5 0 -7 0 6 0", launch(2, 7, 0.8F), slam(15, 19, 1.7F, 18)),
    /** The Olympic Ascension: a twirl, a drag along the ground from behind him, and up they go. */
    RISE(34, 26, "0 50 -8 .08; 2 40 60 .24; 4 -30 78 .28; 6 80 66 .28; 7.5 128 16 .42; 9 152 -15 .82; 10.5 112 -20 1.06; 12 44 -20 1.14; 13.2 12 -4 1.18; 14.5 5 56 1.18; 16 3 112 1.14; 18 6 158 1.02; 21 16 186 .86; 24 40 196 .62; 27 70 190 .28; 30 70 60 .06; 34 60 -6 0",
            "0 -100 -20 0; 34 -110 -20 0",
            "0 30 10 0 0 0 5 0 -7 0 6 0; 4 26 30 0 0 0 4.4 0 -6 0 5 0; 7.5 44 62 8 22 0 7.6 0 -6 0 5 0; 10 40 48 8 18 0 8 0 -6 0 6 0; 12.5 22 -6 0 0 0 4.4 0 -7 0 7 0; 14.5 -6 -34 -5 -8 0 .4 0 -8 1.4 7 0; 17 -12 -40 -6 -10 0 -.2 0 -8 2.4 7 0; 22 -6 -30 -4 -6 0 .4 0 -8 1.8 7 0; 26 12 -12 0 0 0 2.6 0 -7 0 6 0; 34 28 0 0 0 0 4.5 0 -7 0 6 0", s(9, 12, 0.7F), launch(12, 17, 1.4F)),

    // ---------------------------------------------------------------- square held down, and the ones with L1
    /** A storm of short cuts close to his body, then one great cross. */
    FLURRY(46, 38, "0 60 -10 .08; 2.5 30 0 .30; 4 2 2 .95; 6 0 2 1.0; 8 40 40 .42; 10 70 130 .32; 12 20 220 .34; 14 -40 300 .36; 16 50 400 .34; 18 60 490 .34; 20 -20 570 .36; 22 -50 660 .36; 24 40 750 .34; 26 70 700 .30; 28 80 712 .62; 30 14 716 1.05; 32 -96 718 1.12; 34 -206 716 1.05; 36 -290 712 .62; 38 -330 712 .20; 41 -320 714 .03; 46 -300 714 0",
            "0 -100 -20 0; 5 -100 -10 .06; 7 -60 60 .28; 9 -20 150 .34; 11 40 240 .36; 13 -50 330 .34; 15 -60 420 .34; 17 20 500 .36; 19 50 590 .36; 21 -40 680 .34; 23 -70 770 .34; 25 -30 850 .32; 27 -40 676 .30; 28.5 -24 676 .80; 30 -12 720 1.10; 31.5 -8 800 1.12; 33 -8 870 1.0; 35 -20 915 .50; 37 -60 900 .12; 40 -90 760 .02; 46 -110 700 0",
            "0 28 30 0 0 0 4.5 0 -7 0 6 0; 4 36 -48 0 0 0 6 0 -9 0 9 0; 8 26 24 5 0 0 5 0 -7 0 7 0; 12 22 -34 -6 -8 0 4.4 0 -6 1 7 0; 16 24 34 6 8 0 5 0 -6 0 6 1; 20 20 -36 -6 -8 0 4.2 0 -6 1 6 0; 24 24 30 6 6 0 5 0 -6 0 6 0; 27 34 40 4 20 0 6.6 0 -6 0 6 0; 30 18 0 0 -90 0 4 0 -5 .8 5 0; 33 14 -8 0 -250 0 3.4 0 -5 0 5 1; 36 22 -4 0 -348 0 4.4 0 -6 0 5 0; 39 27 0 0 -360 0 4.6 0 -7 0 6 0; 46 28 0 0 -360 0 4.5 0 -7 0 6 0",
            s(3, 6, 0.8F), s(8, 11, 0.45F), s(12, 15, 0.45F), s(16, 19, 0.45F), s(20, 23, 0.45F), s(24, 26, 0.45F), push(28, 35, 1.4F)),
    /** The Cyclone of Chaos: five times round himself, wider and wider. */
    CYCLONE(54, 46, "0 100 -10 .08; 3 92 -6 .42; 5 40 -4 .86; 8 -80 -10 1.0; 11 -230 4 1.04; 14 -385 14 1.08; 17 -545 2 1.10; 20 -705 -12 1.12; 23 -870 -4 1.14; 26 -1035 10 1.16; 29 -1200 6 1.18; 32 -1365 -8 1.18; 35 -1530 -10 1.16; 38 -1680 0 1.06; 41 -1790 6 .74; 44 -1840 0 .30; 47 -1850 -6 .05; 54 -1740 -6 0",
            "0 -80 -16 .08; 3 -88 -4 .42; 5 -140 6 .86; 8 -260 8 1.0; 11 -410 -8 1.04; 14 -565 -12 1.08; 17 -725 6 1.10; 20 -885 14 1.12; 23 -1050 6 1.14; 26 -1215 -8 1.16; 29 -1380 -10 1.18; 32 -1545 6 1.18; 35 -1710 12 1.16; 38 -1860 4 1.06; 41 -1970 -4 .74; 44 -2020 -10 .30; 47 -2030 -14 .05; 54 -1910 -20 0",
            "0 30 30 0 0 0 5 0 -6 0 5 0; 3 20 10 0 10 0 5.4 0 -5 0 4 0; 8 14 0 4 -170 0 3.6 0 -3.4 .8 3.4 0; 14 8 0 -4 -475 0 2.2 0 -3 0 3 .8; 20 16 0 5 -795 0 4.6 0 -3.4 .8 3.4 0; 26 6 0 -4 -1125 0 1.6 0 -3 0 3 .8; 32 14 0 4 -1455 0 3.8 0 -3.4 .8 3.4 0; 38 18 0 0 -1770 0 4.4 0 -5 0 4 .6; 43 26 -6 0 -1800 0 5 0 -7 0 6 0; 54 28 0 0 -1800 0 4.5 0 -7 0 6 0",
            push(4, 10, 0.8F), push(11, 17, 0.8F), push(18, 24, 0.8F), push(25, 31, 0.9F), push(32, 39, 1.2F)),
    /** The Rage of Tartarus: a blade goes out as an anchor, he follows it through the air in a wheel of fire. */
    TARTARUS(52, 42, "0 50 -10 .08; 2 66 50 .22; 4 30 150 .55; 5.5 16 130 1.0; 7 8 60 1.10; 8.5 3 -12 1.12; 12 2 -13 1.06; 14 6 -6 .82; 16 14 40 .76; 18 14 120 .80; 20 12 210 .82; 22 12 300 .84; 24 12 390 .86; 26 11 470 .96; 27.5 10 500 1.0; 29 9 470 1.10; 30.5 7 400 1.12; 32 6 346 1.14; 38 7 346 1.04; 41 16 347 .55; 44 40 350 .14; 47 54 352 .03; 52 60 354 0",
            "0 -100 -20 0; 12 -100 -20 .04; 14 -40 -30 .30; 16 -14 -4 .66; 18 -14 76 .80; 20 -12 166 .82; 22 -12 256 .84; 24 -12 346 .86; 26 -11 440 .96; 27.5 -10 488 1.0; 29 -9 468 1.10; 30.5 -7 400 1.12; 32 -6 346 1.14; 38 -7 346 1.04; 41 -16 347 .55; 44 -40 350 .14; 47 -80 346 .03; 52 -110 340 0",
            "0 28 20 0 0 0 4.5 0 -7 0 6 0; 4 -14 48 6 0 0 1.4 0 -8 0 6 2; 8.5 44 -40 -4 0 0 7 0 -9 0 9 0; 12 34 -24 0 0 0 7.4 0 -8 0 8 0; 15 22 0 0 0 0 3 5 -6 2 5 1; 19 8 0 0 0 0 2 14 -6 6 3 6; 23 -4 0 0 0 0 2 18 -7 7 3 7; 27 -34 0 0 0 0 1.8 15 -8 7 3 7; 30 22 0 0 0 0 4 7 -8 2 8 3; 32 62 0 0 0 0 9 0 -10 0 11 0; 35 68 0 0 0 0 10.2 0 -10 0 11 0; 39 58 0 0 0 0 8.4 0 -10 0 11 0; 44 38 0 0 0 0 5.6 0 -8 0 8 0; 52 28 0 0 0 0 4.5 0 -7 0 6 0",
            s(5, 9, 0.8F), s(15, 20, 0.7F), s(21, 26, 0.7F), slam(29, 33, 1.7F, 32)),
    /** The Charge of Hyperion: anchors a blade, charges after it, turns over in the air and comes down with both. */
    HYPERION(60, 50, "0 50 -10 .08; 2 66 50 .22; 4 30 150 .55; 5.5 16 130 1.0; 7 8 60 1.14; 8.5 3 -10 1.20; 13 1 -10 1.16; 17 2 -8 .96; 20 10 10 .60; 23 16 90 .74; 26 14 190 .90; 29 12 290 1.0; 32 11 390 1.06; 35 10 470 1.08; 37 9 492 1.08; 38.5 8 440 1.12; 40 6 346 1.16; 46 7 346 1.05; 49 16 347 .55; 52 40 350 .14; 55 54 352 .03; 60 60 354 0",
            "0 -100 -20 0; 17 -100 -24 .05; 20 -40 -40 .34; 23 -16 40 .66; 26 -14 140 .84; 29 -12 240 .98; 32 -11 344 1.06; 35 -10 440 1.08; 37 -9 480 1.08; 38.5 -8 438 1.12; 40 -6 346 1.16; 46 -7 346 1.05; 49 -16 347 .55; 52 -40 350 .14; 55 -80 346 .03; 60 -110 340 0",
            "0 28 20 0 0 0 4.5 0 -7 0 6 0; 4 -14 48 6 0 0 1.4 0 -8 0 6 2; 8.5 44 -44 -4 0 0 7 0 -9 0 9 0; 13 26 -50 -4 0 0 7.6 0 -8 0 11 1.6; 17 44 -40 0 0 0 7 0 -9 0 11 0; 19 40 -22 0 0 0 7.4 0 -9 0 10 0; 21 24 0 0 0 0 3 5 -9 2 7 5; 25 6 16 3 0 0 1.8 17 -8 6 5 9; 29 -14 10 2 0 0 1.6 23 -8 8 4 9; 33 -30 0 0 0 0 1.6 23 -9 8 3 8; 36 -38 0 0 0 0 1.8 17 -9 7 4 6; 38.5 20 0 0 0 0 4 7 -8 2 8 3; 40 60 0 0 0 0 9 0 -10 0 11 0; 43 66 0 0 0 0 10.4 0 -10 0 11 0; 47 56 0 0 0 0 8.4 0 -10 0 11 0; 52 38 0 0 0 0 5.6 0 -8 0 8 0; 60 28 0 0 0 0 4.5 0 -7 0 6 0",
            s(5, 9, 0.8F), push(14, 20, 0.9F), s(22, 28, 0.7F), s(29, 35, 0.7F), slam(37, 41, 2.0F, 40)),

    /** Low on the ground both blades sweep forward from behind him, and one fire after the other bursts out of it, further and further. */
    ERUPTION(38, 30, "0 60 -10 .06; 2.5 104 34 .26; 5 150 16 .70; 7 122 -13 1.0; 9 56 -15 1.08; 11 12 -14 1.12; 14 5 -14 1.08; 20 8 -14 .96; 25 24 -12 .40; 29 50 -8 .06; 38 60 -6 0", null,
            "0 30 0 0 0 0 5 0 -7 0 6 0; 3.5 2 0 0 0 0 1 4 -6 2.5 5 3.5; 6.5 34 0 0 0 0 7.4 0 -9 0 8 0; 9 60 0 0 0 0 10 0 -10 0 11 0; 12 70 0 0 0 0 10.8 0 -10 0 12 0; 22 60 0 0 0 0 9.4 0 -10 0 11 0; 29 40 0 0 0 0 6 0 -9 0 9 0; 38 28 0 0 0 0 4.5 0 -7 0 6 0",
            s(6, 11, 0.8F), wave(0.95F, 11, 3.0D), wave(1.0F, 13, 4.9D), wave(1.05F, 15, 6.8D), wave(1.1F, 17, 8.7D), wave(1.15F, 19, 10.6D)),

    // ---------------------------------------------------------------- with his hands
    /** Lifts somebody over his head and tears him apart. */
    TEAR(46, 38, "0 24 -10 -.5; 3 12 -14 -.95; 5 12 -6 -.8; 8 20 36 -.7; 12 24 80 -1; 22 24 80 -1; 25 26 82 -.9; 28 84 34 -1; 34 82 14 -1; 40 70 0 -.4; 46 60 -6 0", null,
            "0 28 0 0 0 0 4.5 0 -7 0 6 0; 3 48 0 0 0 0 6.6 0 -8 0 9 0; 6 42 0 0 0 0 8.6 0 -6 0 7 0; 9 8 0 0 0 0 4 0 -6 0 6 0; 12 -10 0 0 0 0 .8 0 -5.5 0 5.5 0; 17 -13 3 2 0 0 1.4 0 -5.5 0 5.5 0; 22 -10 -3 -2 0 0 .8 0 -5.5 0 5.5 0; 25 -18 0 0 0 0 .4 0 -5.5 0 5.5 0; 28 22 0 0 0 0 4.4 0 -7 0 7 0; 34 28 0 0 0 0 5 0 -7 0 7 0; 46 28 0 0 0 0 4.5 0 -7 0 6 0"),
    /** Throws somebody down, puts a foot on him, and drives the blade home. */
    STOMP(40, 32, "0 24 -10 -.5; 3 10 -14 -.95; 7 6 -30 -.9; 10 20 -10 -.5; 14 24 96 -.7; 18 14 118 -.8; 20.5 6 20 -1; 22 4 -56 -1; 27 4 -54 -1; 32 24 -20 -.4; 40 60 -6 0",
            "0 -24 -10 -.5; 3 -10 -14 -.95; 7 -6 -30 -.9; 12 -40 -40 -.4; 20 -60 -30 -.4; 30 -80 -26 -.2; 40 -110 -20 0",
            "0 28 0 0 0 0 4.5 0 -7 0 6 0; 3 48 0 0 0 0 6.6 0 -8 0 9 0; 7 58 0 0 0 0 9 0 -8 0 8 0; 10 30 -8 0 0 0 5 0 -7 0 9 5; 14 4 22 3 0 0 2.4 0 -7 0 12 3.4; 18 -10 30 4 0 0 1.4 0 -7 0 12 3.4; 22 56 -26 -2 0 0 7.6 0 -8 0 12 3; 27 58 -28 -2 0 0 7.8 0 -8 0 12 3; 33 34 -8 0 0 0 5 0 -7 0 9 3; 40 28 0 0 0 0 4.5 0 -7 0 6 0"),
    /** Runs with somebody in front of him, right through all the others. */
    RAM(30, 27, "0 24 -10 -.5; 3 10 -10 -.95; 6 10 2 -.62; 30 10 2 -.62", null,
            stride("0 28 0 0 0 0 4.5 0 -7 0 6 0; 3 48 0 0 0 0 6.6 0 -8 0 9 0; ", "30 0 0 0 0 3.2", 5, 31)),
    /** And throws him away. */
    HURL(22, 14, "0 10 2 -.62; 3 22 64 -.6; 5 16 50 -.9; 6.5 8 6 -1; 9 8 -8 -1; 15 40 -10 -.3; 22 60 -6 0", null,
            "0 30 0 0 0 0 3.2 0 -7 0 6 0; 3 -14 0 0 0 0 2 0 -8 0 7 1.5; 6.5 38 0 0 0 0 5.6 0 -9 0 10 0; 9 46 0 0 0 0 6.6 0 -9 0 10 0; 15 34 0 0 0 0 5 0 -8 0 8 0; 22 28 0 0 0 0 4.5 0 -7 0 6 0"),

    // ---------------------------------------------------------------- the rest
    /** Both blades fly out and bite, and he pulls himself along the chains to the enemy. */
    ZIP(60, 1, "0 30 -8 0; 60 30 -8 0", null,
            "0 28 0 0 0 0 4.5 0 -7 0 6 0; 2.5 0 0 0 0 0 1.4 0 -8 0 7 2; 5 46 0 0 0 0 6.8 0 -9 0 11 0; 7 40 0 0 0 0 7.6 0 -9 0 9 0; 9 38 0 0 0 0 3 6 -11 3 4 5; 12 30 0 0 0 0 2.4 9 -12 4 6 7; 60 30 0 0 0 0 2.4 9 -12 4 6 7"),
    /** The blades crossed in front of him: whoever strikes at them has a hard time. */
    PARRY(16, 6, "0 40 0 -.5; 1.5 -30 22 -.62; 7 -34 26 -.66; 11 -10 10 -.6; 16 60 -6 0", null,
            "0 28 0 0 0 0 4.5 0 -7 0 6 0; 1.5 20 0 0 0 0 6 0 -8 0 6 0; 4 14 0 0 0 0 6.8 0 -9.5 0 6 0; 8 20 0 0 0 0 6 0 -9 0 6 0; 16 28 0 0 0 0 4.5 0 -7 0 6 0"),
    /** Out of the way: over his shoulder and back on his feet. */
    ROLL(17, 12, "0 60 -6 0; 17 60 -6 0", "0 -110 -20 0; 17 -110 -20 0",
            "0 28 0 0 0 0 4.5 0 -7 0 6 0; 2 62 0 0 0 26 8.6 0 -7 0 6 0; 4 92 10 0 0 104 8 2.0 -8 4 -5 5; 6.5 102 12 0 0 200 7.8 2.6 -7 7 -5 7; 9 98 8 0 0 292 9.4 1.1 -8 6 -4 5; 11.5 60 0 0 0 352 9.4 0 -8 0 4 0; 17 28 0 0 0 360 4.5 0 -7 0 6 0"),
    /** A blade flies out, bites, and drags the enemy to him. The entity knows how far that has got. */
    HOOK(70, 1, "0 30 -8 0; 70 30 -8 0", "0 -100 -20 0; 70 -110 -20 0", "0 28 40 0 0 0 4.5 0 -7 0 6 0; 3 34 -40 0 0 0 5.4 0 -8 0 9 0; 70 34 -40 0 0 0 5.4 0 -8 0 9 0"),
    /** Both blades up, in triumph. */
    SHOUT(34, 26, "0 60 -10 .04; 4 80 10 .22; 8 62 48 .42; 11 46 62 .46; 16 40 60 .44; 21 46 62 .44; 25 70 34 .22; 29 70 0 .04; 34 60 -6 0", null,
            "0 24 0 0 0 0 4 0 -6 0 5 0; 5 6 0 0 0 0 2.4 0 -5 0 5 0; 10 -20 0 0 0 0 .2 0 -5 0 5 0; 21 -18 0 0 0 0 .3 0 -5 0 5 0; 27 10 0 0 0 0 2.6 0 -6 0 5 0; 34 28 0 0 0 0 4.5 0 -7 0 6 0");

    public static final int RIGHT_HAND = 1;
    public static final int LEFT_HAND = -1;
    /** Every move fits into so many bits. */
    static final int BITS = 5;

    /**
     * Between two ticks the blades bite. What else they do to whoever they hit, when it shakes the ground (-1: not at all), and
     * how far in front of him that is (0: where the blades come down).
     */
    public record Strike(int from, int to, float power, boolean lifts, boolean pushes, int impact, double ahead) {
    }

    private static Strike s(int from, int to, float power) {
        return new Strike(from, to, power, false, false, -1, 0.0D);
    }

    private static Strike launch(int from, int to, float power) {
        return new Strike(from, to, power, true, false, -1, 0.0D);
    }

    private static Strike push(int from, int to, float power) {
        return new Strike(from, to, power, false, true, -1, 0.0D);
    }

    private static Strike slam(int from, int to, float power, int impact) {
        return new Strike(from, to, power, false, false, impact, 0.0D);
    }

    private static Strike wave(float power, int impact, double ahead) {
        return new Strike(-9, -9, power, true, false, impact, ahead);
    }

    /** Running steps from one tick to another, six ticks for two of them, after what comes first. "hold" is the rest of the body. */
    private static String stride(String first, String hold, int from, int to) {
        StringBuilder keys = new StringBuilder(first);
        for (int half = 0; from + half * 1.5F <= to; half++) {
            String feet = switch (half % 4) {
                case 0 -> " -9.5 0 8 1";
                case 1 -> " -1 0 -1 6";
                case 2 -> " 8 1 -9.5 0";
                default -> " -1 6 -1 0";
            };
            keys.append(half == 0 ? "" : "; ").append(from + half * 1.5F).append(' ').append(hold).append(half % 2 == 0 ? " 0" : " 1.2").append(feet);
        }
        return keys.toString();
    }

    public final int ticks;
    /** From then on the next one may follow. */
    public final int next;
    public final Strike[] strikes;
    private final Track right;
    private final Track left;
    private final Track body;

    Move(int ticks, int next, String right, String left, String body, Strike... strikes) {
        this.ticks = ticks;
        this.next = next;
        this.strikes = strikes;
        this.right = Track.of(3, right);
        this.left = left == null ? this.right.mirrored(0.0F, 0) : Track.of(3, left);
        this.body = Track.of(11, body.isEmpty() ? "0 28 0 0 0 0 4.5 0 -7 0 6 0" : body);
    }

    /**
     * Where somebody he has in his hands is: so far to his right, up and in front of him (in blocks, his feet), and turned over
     * so far towards him and to his right (in degrees).
     */
    private static final class Grip {
        private static final Track TEAR = Track.of(5, "4 0 .10 1.0 0 0; 6 -.2 .35 .95 0 10; 9 -.7 1.5 .75 0 60; 12 -.95 2.42 .12 0 90; 17 -.95 2.38 .10 0 92; 22 -.95 2.42 .10 0 88; 25 -.95 2.46 .10 0 90");
        private static final Track STOMP = Track.of(5, "4 0 .15 1.0 0 0; 6.5 0 .62 1.0 -42 0; 9 0 .14 .85 -90 0; 10.5 0 .20 .85 -84 0; 12 0 .14 .85 -90 0; 20.5 0 .14 .85 -90 0; 22 0 .10 .85 -90 0");
        private static final Track RAM = Track.of(5, "4 0 .10 1.0 0 0; 7 0 .42 1.0 -14 0; 30 0 .42 1.0 -14 0");
        private static final Track HURL = Track.of(5, "0 0 .42 1.0 -14 0; 3 0 1.5 .55 30 0; 5 0 1.5 1.0 0 0; 6.5 0 1.0 1.6 -50 0");
    }

    /** From this tick on somebody is in his hands (-1: this is no such move), and at that one he lets go. */
    public int grabs() {
        return switch (this) {
            case TEAR, STOMP, RAM -> 4;
            case HURL -> 0;
            default -> -1;
        };
    }

    public int lets() {
        return switch (this) {
            case TEAR -> 26;
            case STOMP -> 22;
            case RAM -> 1000;
            case HURL -> 6;
            default -> -1;
        };
    }

    public float[] grip(float tick) {
        return (switch (this) {
            case STOMP -> Grip.STOMP;
            case RAM -> Grip.RAM;
            case HURL -> Grip.HURL;
            default -> Grip.TEAR;
        }).at(tick);
    }

    /** Until this tick he still turns after his enemy; from then on the blow falls where it falls. */
    public int locks() {
        return grabs() >= 0 ? grabs() + 1 : chained() ? 6 : strikes.length == 0 ? 0 : strikes[0].from() + 1;
    }

    /** How short he takes the chains for somebody close to him (1: always at full length). */
    public float shortest() {
        return switch (this) {
            case STAB, PLUME, HAMMER, HAMMER_LEFT, SKYFALL -> 0.52F;
            case WHIRL, WHEEL, WHEELS, RISE, FLURRY -> 0.66F;
            case RING, RINGS -> 0.80F;
            default -> 1.0F;
        };
    }

    /** It strikes all round, so it does not matter which way he looks. */
    public boolean round() {
        return this == RING || this == RINGS || this == CYCLONE;
    }

    /** Both hands are needed: the blades are on his back meanwhile. */
    public boolean bare() {
        return this == TEAR || this == RAM || this == HURL;
    }

    /** The chains reach for somebody: how far they have got the entity knows, not the path. */
    public boolean chained() {
        return this == HOOK || this == ZIP;
    }

    /** The heavy ones burn yellow, the light ones red. */
    public float heat() {
        return switch (this) {
            case STAB, WHIRL, WHEEL, RING, WHEELS, HOOK, SHOUT, NONE, TEAR, RAM, HURL, ROLL, PARRY -> 0.0F;
            case RINGS -> 0.45F;
            default -> 1.0F;
        };
    }

    /** Whether he is in the air for a part of it, and how far it carries him (in blocks). */
    public double leap() {
        return this == TARTARUS ? 3.4D : this == HYPERION ? 5.2D : this == SKYFALL ? 1.2D : this == ROLL ? 3.8D : 0.0D;
    }

    public static float smooth(float x) {
        x = Mth.clamp(x, 0.0F, 1.0F);
        return x * x * (3.0F - 2.0F * x);
    }

    /** Angle to the right and angle up (in radians), and how far out (below 0: how far the arm is stretched out). */
    public Vec3 path(int hand, float tick) {
        float[] at = (hand == RIGHT_HAND ? right : left).at(tick);
        return new Vec3(at[0] * Mth.DEG_TO_RAD, at[1] * Mth.DEG_TO_RAD, at[2]);
    }

    public float[] body(float tick) {
        return body.at(tick);
    }

    /** That direction in the world, for somebody who looks along this yaw (in degrees). */
    public static Vec3 direction(Vec3 path, float yaw) {
        double turn = Math.toRadians(yaw) + path.x;
        double flat = Math.cos(path.y);
        return new Vec3(-Math.sin(turn) * flat, Math.sin(path.y), Math.cos(turn) * flat);
    }
}
