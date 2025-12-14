/* An Huynh */

//________[VARIABLES]________//

/* serial data */
let serial;                 
let latestData = "waiting for data";
let latestX = 0;            // raw board values
let latestY = 0;

let sensorX = 0;            // mapped + smoothed canvas coordinates
let sensorY = 0;
let smoothX = 0;
let smoothY = 0;
let hasSensor = false;      // valid data

/* tilt motion */
let normX = 0;
let normY = 0;
let velX = 0;
let velY = 0;
let friction = 0.8;      // friction
let speedScale = 0.20;   // speed for given tilt

/* garden */
let garden;             // cell array
let horizon;            // grid dimension
let space = 15;         // cell size
let domain = 1000;      // canvas width
let range = 1000;       // canvas height
let stilling = false;   // is clearing cells
let hush = 100;         // clear rate

/* continuous trail */
let lastDrawX = null;
let lastDrawY = null;
let drawSpacing = 5;    // pixels between trail 


//________[SYMMETRY HELPER]________//

function forEachSymPoint(x, y, fn) {
  const points = [
    { x: x,           y: y },
    { x: width - x,   y: y },
    { x: x,           y: height - y },
    { x: width - x,   y: height - y }
  ];

  const seen = new Set();
  for (const p of points) {
    const key = `${Math.round(p.x)}_${Math.round(p.y)}`;
    if (!seen.has(key)) {
      seen.add(key);
      fn(p.x, p.y);
    }
  }
}

//________[SETUP]________//

function setup() {
  createCanvas(domain, range);
  horizon = floor(domain / space);

  // start the control point in the middle
  sensorX = width / 2;
  sensorY = height / 2;

  let canvas = document.querySelector("canvas");
  canvas.oncontextmenu = () => false;

  // set up grid
  garden = [];
  for (let i = 0; i < horizon; i++) {
    garden[i] = [];
    for (let j = 0; j < horizon; j++) {
      garden[i][j] = new Cell();
    }
  }

  background(240, 233, 213);

  // serial setup
  serial = new p5.SerialPort();

  serial.list();               
  serial.open("COM5");          

  serial.on('connected', serverConnected);
  serial.on('list', gotList);
  serial.on('data', gotData);
  serial.on('error', gotError);
  serial.on('open', gotOpen);
  serial.on('close', gotClose);

  textSize(16);
}

//________[SERIAL HELPERS]________//

function serverConnected() {
  console.log("Connected to Server");
}

function gotList(thelist) {
  console.log("List of Serial Ports:");
  for (let i = 0; i < thelist.length; i++) {
    console.log(i + " " + thelist[i]);
  }
}

function gotOpen() {
  console.log("Serial Port is Open");
}

function gotClose() {
  console.log("Serial Port is Closed");
  latestData = "Serial Port is Closed";
}

function gotError(theerror) {
  console.log(theerror);
}

//________[MOTION/DATA HELPERS]________//

function curvedTilt(n, curve = 3.5) {
  n = constrain(n, -1, 1);
  const s = n < 0 ? -1 : 1;
  return s * Math.pow(Math.abs(n), curve);
}

function gotData() {
  let currentString = serial.readLine();
  if (!currentString) return;

  currentString = currentString.trim();
  if (currentString.length === 0) return;

  latestData = currentString;

  let values = currentString.split(",");
  if (values.length < 2) return;

  let x = parseFloat(values[0]);
  let y = parseFloat(values[1]);
  if (isNaN(x) || isNaN(y)) return;

  latestX = x;
  latestY = y;
  hasSensor = true;

  
  normX = -(latestX / 2.25);
  normY = (latestY / 2.25);
  normX = curvedTilt(normX, 1.8);
  normY = curvedTilt(normY, 1.8);
}

function controlX() {
  return hasSensor ? sensorX : mouseX;
}

function controlY() {
  return hasSensor ? sensorY : mouseY;
}

//________[DRAW]________//

function draw() {
  background(240, 233, 213);

  // motion
  if (hasSensor) {
    // push in the direction of the tilt
    velX = velX * friction + normX * speedScale;
    velY = velY * friction + normY * speedScale;

    // deltaTime keeps motion more consistent across frame rates
    let dt = deltaTime / 16.67; // ~1 at 60fps

    sensorX = constrain(sensorX + velX * dt, 0, width);
    sensorY = constrain(sensorY + velY * dt, 0, height);
  }

  // cells breathe / age
  for (let i = 0; i < horizon; i++) {
    for (let j = 0; j < horizon; j++) {
      garden[i][j].moment();
    }
  }

  //occasional spontaneous stirring
  if (frameCount % 50 === 0) {
    stir();
  }

  // reveal the garden
  for (let i = 0; i < horizon; i++) {
    for (let j = 0; j < horizon; j++) {
      garden[i][j].reveal(i * space, j * space, space);
    }
  }

  // clearing around the control point (board/mouse)
  if (stilling) {
    let perFrame = floor(hush / max(frameRate(), 1));
    still(controlX(), controlY(), perFrame);
  }
  
  if (hasSensor) {
    autoDrawTrail();
  }

  // debug marker for the control point
  noFill();
  stroke(80, 120);
  circle(controlX(), controlY(), 30);

  // debug text
  noStroke();
  fill(0);
  //text(`X: ${latestX.toFixed(2)}   Y: ${latestY.toFixed(2)}`, 10, 20);
  if (!hasSensor) {
    text("(using mouse until board data arrives)", 10, 40);
  }
}


//________[TRAIL LOGIC]________//

function autoDrawTrail() {
  let cx = controlX();
  let cy = controlY();

  // First time: just start the trail at this point
   if (lastDrawX === null) {
    lastDrawX = cx;
    lastDrawY = cy;

    forEachSymPoint(cx, cy, (sx, sy) => {
      touch(sx, sy);
    });
    return;
  }
  // Distance since last draw point
  let d = dist(cx, cy, lastDrawX, lastDrawY);

  // Only draw if we moved a bit, and fill in along the path
  if (d >= drawSpacing) {
    let steps = floor(d / drawSpacing);
    for (let i = 1; i <= steps; i++) {
      let t = i / steps;
      let ix = lerp(lastDrawX, cx, t);
      let iy = lerp(lastDrawY, cy, t);
      forEachSymPoint(ix, iy, (sx, sy) => {
        touch(sx, sy);
      });
    }
    lastDrawX = cx;
    lastDrawY = cy;
  }
}

//________[GARDEN FUNCTIONS]________//

function stir() {
  for (let i = 0; i < horizon; i++) {
    for (let j = 0; j < horizon; j++) {
      let cell = garden[i][j];
      let neighbors = whisper(i, j);
      if (!cell.present && neighbors > 0 && random() < 0.002 * neighbors) {
        cell.arise();
      }
    }
  }
}

function whisper(x, y) {
  let sum = 0;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      if (i === 0 && j === 0) continue;
      let col = x + i;
      let row = y + j;
      if (col >= 0 && col < horizon && row >= 0 && row < horizon) {
        let neighbor = garden[col][row];
        if (neighbor.present) sum++;
      }
    }
  }
  return sum;
}

function touch(x, y) {
  let i = floor(x / space);
  let j = floor(y / space);
  if (i >= 0 && i < horizon && j >= 0 && j < horizon) {
    garden[i][j].arise();
  }
}

function scatter(amount) {
  let count = 0;
  while (count < amount) {
    let i = floor(random(horizon));
    let j = floor(random(horizon));
    let c = garden[i][j];
    if (!c.present && !c.drifting) {
      c.arise();
      count++;
    }
  }
}

function stillAt(mx, my, amount) {
  let heartX = floor(mx / space);
  let heartY = floor(my / space);

  let present = [];

  // collect all present cells and measure distance from heart
  for (let i = 0; i < horizon; i++) {
    for (let j = 0; j < horizon; j++) {
      let c = garden[i][j];
      if (c.present && !c.drifting) {
        let dx = i - heartX;
        let dy = j - heartY;
        let distance = sqrt(dx * dx + dy * dy);
        present.push({ i, j, distance });
      }
    }
  }

  // sort by distance from heart
  present.sort((a, b) => a.distance - b.distance);

  // fade out the closest cells first
  for (let n = 0; n < amount && n < present.length; n++) {
    let { i, j } = present[n];
    garden[i][j].drift();
  }
}
// symmetric: apply clearing around 4 mirrored centers
function still(mx, my, amount) {
  // divide amount across the 4 centers so total "strength" stays similar
  let per = max(1, floor(amount / 4));

  forEachSymPoint(mx, my, (sx, sy) => {
    stillAt(sx, sy, per);
  });
}


// core: bloom around one center (no symmetry)
function bloomAt(mx, my, amount, reach = 5) {
  let heartX = floor(mx / space);
  let heartY = floor(my / space);

  // collect present cells near the heart
  let here = [];
  for (let i = heartX - reach; i <= heartX + reach; i++) {
    for (let j = heartY - reach; j <= heartY + reach; j++) {
      if (i >= 0 && i < horizon && j >= 0 && j < horizon) {
        let d = dist(i, j, heartX, heartY);
        if (d <= reach && garden[i][j].present) {
          here.push({ i, j });
        }
      }
    }
  }

  if (here.length === 0) {
    scatter(amount);
    return;
  }

  for (let n = 0; n < amount; n++) {
    let origin = random(here);
    let di = floor(random(-1, 2));
    let dj = floor(random(-1, 2));
    if (di === 0 && dj === 0) continue;

    let ni = origin.i + di;
    let nj = origin.j + dj;

    if (ni >= 0 && ni < horizon && nj >= 0 && nj < horizon) {
      let neighbor = garden[ni][nj];
      if (!neighbor.present && !neighbor.drifting) {
        neighbor.arise();
      }
    }
  }
}

// symmetric: bloom around 4 mirrored centers
function bloom(amount, reach = 5) {
  let cx = controlX();
  let cy = controlY();

  // divide amount across four centers
  let per = max(1, floor(amount / 4));

  forEachSymPoint(cx, cy, (sx, sy) => {
    bloomAt(sx, sy, per, reach);
  });
}

//________[MOUSE FUNCTIONS]________//

function mousePressed() {
  if (mouseButton === RIGHT) {
    stilling = true;
  }
  return false;
}

function mouseReleased() {
  if (mouseButton === RIGHT) {
    stilling = false;
  }
}


function mouseDragged() {
  // intentionally left empty
}

function mouseWheel(now) {
  let speed = abs(now.deltaY);
  let amount = floor(map(speed, 0, 500, 1, horizon * horizon * 0.002, true));

  if (now.deltaY < 0) {
    bloom(amount * 0.3, 3);              // bloom around the control point
  } else {
    still(controlX(), controlY(), amount * 0.3); // clear around the control point
  }

  return false;
}
