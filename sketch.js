// ─────────────────────────────────────────────
//  CONSTELLATION CLOCK
//  A telescope-view star clock built in p5.js
// ─────────────────────────────────────────────

// --- Global State ---
// Arrays hold our star data as objects {x, y, phase, ...}
// They are filled once in setup() and reused every draw()
let hourStars = []        // 12 objects: { x, y, phase }
let minuteClusters = []   // 12 objects: { cx, cy, phase, subDots:[{x,y},...] }
let bgStars = []          // ~150 tiny background stars: { x, y, size, phase }

// Classical Arabic/Urdu names of the 12 zodiac constellations (Noto Nastaliq hover labels)
const CONSTELLATION_NAMES = [
  'الحَمَل',      // 1  Aries      — حمل
  'الثَّوْر',     // 2  Taurus     — ثور
  'الجَوْزَاء',   // 3  Gemini     — جوزا
  'السَّرَطَان',   // 4  Cancer     — سرطان
  'الأَسَد',      // 5  Leo        — اسد
  'السُّنْبُلَة',  // 6  Virgo      — سنبلہ
  'الْمِيزَان',   // 7  Libra      — میزان
  'العَقْرَب',    // 8  Scorpio    — عقرب
  'القَوْس',      // 9  Sagittarius — قوس
  'الجَدْي',      // 10 Capricorn  — جدی
  'الدَّلْو',     // 11 Aquarius   — دلو
  'الحُوت'        // 12 Pisces     — حوت
]

// Shooting star state — one at a time
let shootingStar = { active: false }
let lastShootTime         // millis() snapshot used to count 5-second intervals

// Pause toggle — press any mouse button to freeze time
let paused = false
let pausedH, pausedM, pausedS

// Debug overlay — press 'd' to reveal live H/M/S values
let debugMode = false


// ─────────────────────────────────────────────
//  SETUP — runs once at launch
// ─────────────────────────────────────────────
function setup() {
  createCanvas(800, 800)
  textFont('monospace')

  generateBackgroundStars()   // tiny static star field
  generateHourStars()         // 12 hour constellation stars
  generateMinuteClusters()    // 12 minute clusters of 5 sub-dots each

  // Subtract 5000ms so the first shooting star fires 5s after launch, not immediately
  lastShootTime = millis() - 5000
}


// ─────────────────────────────────────────────
//  DRAW — runs ~60 times per second
// ─────────────────────────────────────────────
function draw() {
  // Deep space background — redraws every frame to clear previous positions
  background(5, 5, 20)

  // Read live time (or frozen time if paused)
  // (hour()%12)||12 maps 0→12 so noon shows all 12 stars instead of 0
  let h = paused ? pausedH : (hour() % 12) || 12
  let m = paused ? pausedM : minute()
  let s = paused ? pausedS : second()

  // Draw layers from back to front
  drawBackgroundStars()
  updateAndDrawShootingStar()
  drawConnectionLines(h, m)   // lines drawn before dots so dots sit on top
  drawMinuteClusters(m)
  drawHourStars(h)
  drawVignette()              // telescope overlay — always the very top layer

  // Optional overlays
  if (debugMode) drawDebug(h, m, s)
  if (paused)    drawPauseLabel()
}


// ─────────────────────────────────────────────
//  GENERATION — called once in setup()
// ─────────────────────────────────────────────

// Place 12 hour stars with rejection sampling (no two stars closer than 65px)
function generateHourStars() {
  let attempts = 0
  while (hourStars.length < 12 && attempts < 2000) {
    let x = random(110, 690)
    let y = random(110, 690)
    if (!isOverlapping(x, y, hourStars.map(s => ({ x: s.x, y: s.y })), 65)) {
      hourStars.push({ x, y, phase: random(TWO_PI) })
    }
    attempts++
  }
}

// Place 12 minute cluster centres, then generate 5 sub-dots per cluster
// Cluster centres also avoid overlapping with hour stars
function generateMinuteClusters() {
  // Combine all occupied positions for the overlap check
  let occupied = hourStars.map(s => ({ x: s.x, y: s.y }))
  let attempts = 0

  while (minuteClusters.length < 12 && attempts < 2000) {
    let cx = random(110, 690)
    let cy = random(110, 690)
    if (!isOverlapping(cx, cy, occupied, 60)) {
      // Generate 5 sub-dots scattered around the cluster centre
      let subDots = []
      for (let i = 0; i < 5; i++) {
        subDots.push({
          x: cx + random(-22, 22),
          y: cy + random(-22, 22)
        })
      }
      let cluster = { cx, cy, phase: random(TWO_PI), subDots }
      minuteClusters.push(cluster)
      occupied.push({ x: cx, y: cy })
    }
    attempts++
  }
}

// Generate ~150 tiny background stars — pure decoration
function generateBackgroundStars() {
  for (let i = 0; i < 150; i++) {
    bgStars.push({
      x: random(width),
      y: random(height),
      size: random(0.5, 2.2),
      phase: random(TWO_PI)
    })
  }
}


// ─────────────────────────────────────────────
//  DRAWING — called every frame from draw()
// ─────────────────────────────────────────────

// Draw the tiny star field in the background
function drawBackgroundStars() {
  noStroke()
  for (let s of bgStars) {
    let b = twinkleBrightness(s.phase, 0.05)  // background stars twinkle faster
    let a = map(b, 0.65, 1.0, 60, 160)
    fill(200, 210, 255, a)
    circle(s.x, s.y, s.size * b)
  }
}


// Draw all 12 minute clusters, computing each cluster's state from current minute
function drawMinuteClusters(m) {
  // How many full clusters of 5 minutes are complete?
  let fullClusters = floor(m / 5)   // e.g. minute=47 → 9 full clusters
  let remainder    = m % 5          // e.g. minute=47 → 2 extra sub-dots

  for (let i = 0; i < minuteClusters.length; i++) {
    let cluster = minuteClusters[i]

    if (i < fullClusters) {
      drawCluster(cluster, 'full', 5)
    } else if (i === fullClusters && remainder > 0) {
      drawCluster(cluster, 'partial', remainder)
    } else {
      drawCluster(cluster, 'inactive', 0)
    }
  }
}

// Draw a single cluster in the given state
// state = 'full' | 'partial' | 'inactive'
// litCount = how many sub-dots to light up
function drawCluster(cluster, state, litCount) {
  let b = twinkleBrightness(cluster.phase, 0.025)

  if (state === 'inactive') {
    // Just a single dim marker at the cluster centre
    push()
    noStroke()
    fill(40, 50, 80, 100)
    circle(cluster.cx, cluster.cy, 4)
    pop()
    return
  }

  // Pick the colour palette for this cluster state
  // full = bright teal, partial = vivid violet
  let clusterCol = state === 'full' ? [60, 230, 200] : [200, 80, 255]

  // Draw gradient lines between the lit sub-dots
  for (let i = 0; i < litCount - 1; i++) {
    let a = cluster.subDots[i]
    let bDot = cluster.subDots[i + 1]
    // Gradient runs from the cluster colour to a slightly lighter/shifted tint
    let endCol = state === 'full' ? [120, 255, 220] : [240, 140, 255]
    drawGradientLine(a.x, a.y, bDot.x, bDot.y,
      clusterCol, 110,
      endCol,     110,
      0.8)
  }

  // Draw each sub-dot
  for (let i = 0; i < cluster.subDots.length; i++) {
    let dot = cluster.subDots[i]
    let lit = i < litCount

    if (lit) {
      let col = clusterCol
      drawGlow(dot.x, dot.y, 6 * b, col[0], col[1], col[2])
    } else {
      push()
      noStroke()
      fill(40, 55, 90, 80)
      circle(dot.x, dot.y, 3)
      pop()
    }
  }
}

// Draw all three tiers of connection lines
// Tier 1: thick gold lines between consecutive active hour stars
// Tier 2: medium blue-white lines from each active hour star to each active minute cluster
// Tier 3 (within-cluster lines) are drawn inside drawCluster() above
function drawConnectionLines(h, m) {
  let fullClusters = floor(m / 5)
  let remainder    = m % 5
  // Active cluster count = full clusters + 1 if there's a remainder
  let activeClusters = fullClusters + (remainder > 0 ? 1 : 0)

  // --- Tier 1: hour star to hour star (gradient gold → deep orange) ---
  for (let i = 0; i < h - 1; i++) {
    let a = hourStars[i]
    let b = hourStars[i + 1]
    drawGradientLine(a.x, a.y, b.x, b.y,
      [255, 200, 60],  200,   // warm gold at start
      [255, 110, 30],  200,   // deep orange at end
      2.5)
  }

  // --- Tier 2: last active hour star → each active minute cluster (gradient gold → teal) ---
  if (h > 0 && activeClusters > 0) {
    let lastHour = hourStars[h - 1]
    for (let i = 0; i < activeClusters; i++) {
      let cl = minuteClusters[i]
      drawGradientLine(lastHour.x, lastHour.y, cl.cx, cl.cy,
        [255, 200, 60],  150,   // gold at the hour-star end
        [60, 230, 200],  150,   // teal at the minute-cluster end
        1.2)
    }
  }
}


// ─────────────────────────────────────────────
//  SHOOTING STAR
// ─────────────────────────────────────────────

function updateAndDrawShootingStar() {
  // Trigger a new shooting star every 5 seconds if none is active
  if (!shootingStar.active && millis() - lastShootTime > 5000) {
    shootingStar = spawnShootingStar()
    lastShootTime = millis()
  }

  if (!shootingStar.active) return

  // Advance position
  shootingStar.x += cos(shootingStar.angle) * shootingStar.speed
  shootingStar.y += sin(shootingStar.angle) * shootingStar.speed
  shootingStar.travelled += shootingStar.speed

  // Deactivate once it travels its full distance or exits the canvas
  if (shootingStar.travelled >= shootingStar.totalDist ||
      shootingStar.x > width + 50 || shootingStar.y > height + 50) {
    shootingStar.active = false
    return
  }

  // Draw the streak: short line segments with alpha fading toward the tail
  push()
  translate(shootingStar.x, shootingStar.y)
  rotate(shootingStar.angle)
  for (let i = 0; i < shootingStar.length; i += 4) {
    let a = map(i, 0, shootingStar.length, 200, 0)      // bright at head, fades at tail
    let w = map(i, 0, shootingStar.length, 2.5, 0.3)    // thick at head, thin at tail
    stroke(255, 255, 230, a)
    strokeWeight(w)
    line(-i, 0, -(i + 4), 0)                           // drawn behind the head
  }
  // Bright tip
  noStroke()
  fill(255, 255, 250, 220)
  circle(0, 0, 3)
  pop()
}

// Create a new shooting star starting from the top or left edge
function spawnShootingStar() {
  let x, y
  // 50/50 chance: spawn from top edge or left edge
  if (random() < 0.5) {
    x = random(50, width - 50)
    y = 0
  } else {
    x = 0
    y = random(50, height / 2)
  }
  return {
    active: true,
    x, y,
    angle: random(PI / 6, PI / 3),   // 30–60 degrees downward-right
    speed: random(12, 20),
    length: random(80, 160),
    totalDist: random(200, 400),
    travelled: 0
  }
}


// ─────────────────────────────────────────────
//  TELESCOPE VIGNETTE
//  Uses the Canvas2D API via drawingContext to create a radial gradient.
//  Drawn as the very last layer so it sits over everything.
// ─────────────────────────────────────────────
function drawVignette() {
  let cx = width / 2
  let cy = height / 2
  // Inner radius: transparent (clear view zone)
  // Outer radius: fades to near-opaque black (eyepiece edge)
  let grad = drawingContext.createRadialGradient(cx, cy, 190, cx, cy, 530)
  grad.addColorStop(0,    'rgba(0,0,0,0)')
  grad.addColorStop(0.55, 'rgba(0,0,0,0)')
  grad.addColorStop(1,    'rgba(0,0,0,0.97)')

  drawingContext.fillStyle = grad
  drawingContext.fillRect(0, 0, width, height)
}


// ─────────────────────────────────────────────
//  UTILITIES
// ─────────────────────────────────────────────

// Returns a brightness multiplier (0.65–1.0) that oscillates over time.
// `speed` controls how fast the twinkle cycles (higher = faster).
function twinkleBrightness(phase, speed) {
  return map(sin(frameCount * speed + phase), -1, 1, 0.65, 1.0)
}

// Draw a glowing dot using Canvas2D shadowBlur.
// Always reset shadowBlur to 0 after — otherwise EVERY subsequent draw call gets a glow.
function drawGlow(x, y, size, r, g, b) {
  push()
  drawingContext.shadowBlur = 18
  drawingContext.shadowColor = `rgba(${r}, ${g}, ${b}, 0.85)`
  noStroke()
  fill(r, g, b)
  circle(x, y, size)
  pop()
  // pop() does NOT reset drawingContext, so we reset manually
  drawingContext.shadowBlur = 0
}

// Draw a line with a linear gradient between two RGBA colours.
// col1/col2 are [r,g,b] arrays; alpha1/alpha2 are 0–255.
function drawGradientLine(x1, y1, x2, y2, col1, alpha1, col2, alpha2, weight) {
  let grad = drawingContext.createLinearGradient(x1, y1, x2, y2)
  grad.addColorStop(0, `rgba(${col1[0]},${col1[1]},${col1[2]},${(alpha1/255).toFixed(3)})`)
  grad.addColorStop(1, `rgba(${col2[0]},${col2[1]},${col2[2]},${(alpha2/255).toFixed(3)})`)
  drawingContext.save()
  drawingContext.strokeStyle = grad
  drawingContext.lineWidth = weight
  drawingContext.beginPath()
  drawingContext.moveTo(x1, y1)
  drawingContext.lineTo(x2, y2)
  drawingContext.stroke()
  drawingContext.restore()
}

// Returns true if point (x,y) is within minDist of any point in the array
function isOverlapping(x, y, arr, minDist) {
  for (let p of arr) {
    if (dist(x, y, p.x, p.y) < minDist) return true
  }
  return false
}

// Draw live H/M/S debug overlay (toggle with 'd')
function drawDebug(h, m, s) {
  push()
  fill(255, 255, 100, 200)
  noStroke()
  textSize(13)
  textAlign(LEFT, TOP)
  text(`H: ${h} (raw: ${hour()})`, 20, 20)
  text(`M: ${m} → full clusters: ${floor(m/5)}, remainder: ${m%5}`, 20, 38)
  text(`S: ${s}`, 20, 56)
  pop()
}

// Draw a small PAUSED label
function drawPauseLabel() {
  push()
  fill(255, 200, 80, 200)
  noStroke()
  textSize(12)
  textAlign(RIGHT, TOP)
  text('PAUSED — click to resume', width - 20, 20)
  pop()
}


// ─────────────────────────────────────────────
//  INTERACTION
// ─────────────────────────────────────────────

// Hover: show the hour number label above active hour stars
function mouseMoved() {
  // handled directly in draw-time by checking mouseX/mouseY each frame
  // We use a redraw approach: the label is drawn if the mouse is close enough
  redraw()
}

// We draw hover labels at the end of drawHourStars, so let's handle it in draw()
// Renders the classical Arabic constellation name in Noto Nastaliq above the active star.
function drawHourStarLabels(activeCount) {
  for (let i = 0; i < activeCount; i++) {
    let s = hourStars[i]
    if (dist(mouseX, mouseY, s.x, s.y) < 24) {
      drawingContext.save()
      drawingContext.font = '400 22px "Noto Nastaliq Urdu"'
      drawingContext.textAlign = 'center'
      drawingContext.direction = 'rtl'
      drawingContext.shadowBlur = 14
      drawingContext.shadowColor = 'rgba(255, 200, 60, 0.9)'
      drawingContext.fillStyle = 'rgba(255, 240, 185, 0.95)'
      drawingContext.fillText(CONSTELLATION_NAMES[i], s.x, s.y - 14)
      drawingContext.restore()
    }
  }
}

// Click: toggle pause / resume
function mousePressed() {
  if (!paused) {
    pausedH = (hour() % 12) || 12
    pausedM = minute()
    pausedS = second()
  }
  paused = !paused
}

// Key press: 'd' toggles debug overlay
function keyPressed() {
  if (key === 'd' || key === 'D') {
    debugMode = !debugMode
  }
}


// Draw all 12 hour stars — first `activeCount` are bright golden with glow.
// Also draws hover labels when the mouse is near an active star.
function drawHourStars(activeCount) {
  for (let i = 0; i < hourStars.length; i++) {
    let s = hourStars[i]
    let active = i < activeCount
    let b = twinkleBrightness(s.phase, 0.025)

    if (active) {
      drawGlow(s.x, s.y, 10 * b, 255, 200, 60)
    } else {
      push()
      noStroke()
      fill(80, 90, 120, 140)
      circle(s.x, s.y, 5)
      pop()
    }
  }
  // Draw hover labels over active stars
  drawHourStarLabels(activeCount)
}
