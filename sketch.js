function setup() {
    createCanvas(800, 800);
    noLoop();
}

function draw() {
    background(135, 206, 235);
    fill(255, 255, 0); // Yellow fill
    stroke(255, 165, 0); // Orange stroke
    strokeWeight(15);
    circle(600, 150, 100);
    // Draw the sun rays
    for (let i = 0; i < 360; i += 30) {
        let x1 = 600 + cos(radians(i)) * 50;
        let y1 = 150 + sin(radians(i)) * 50;
        let x2 = 600 + cos(radians(i)) * 70;
        let y2 = 150 + sin(radians(i)) * 70;
        line(x1, y1, x2, y2);
    }
    // Start drawing the grass blades
    stroke(34, 139, 34); // Green stroke
    strokeWeight(5);
    for (let x = 0; x < width; x += 15) {
        x2 = x + random(-5, 5);
        y2 = random(700, 750);
        line (x, 800, x2, y2);
    }
    // This helps me draw the clouds in a more organized way
    function drawCloud(x, y) {
        fill(255);
        noStroke();
        ellipse(x, y, 80, 60);
        ellipse(x - 40, y + 10, 60, 50); //left puff
        ellipse(x + 40, y + 10, 60, 50); //right puff
        ellipse(x - 20, y - 20, 60, 50); //bottom puff
        ellipse(x + 20, y - 20, 60, 50); //bottom puff
    }

    drawCloud(150, 100);
    drawCloud(400, 80);
    drawCloud(300, 150);
}