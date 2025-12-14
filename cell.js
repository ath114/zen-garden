class Cell {
  constructor() {
    this.present = false;  // alive
    this.drifting = false; // fading out

    this.breaths = 0;      // age
    this.cadence = 0.025;  // pace

    this.presence = 0;     // intensity (alpha for live cell)
    this.echo = 0;         // remaining breath for drifting cell

    // how strongly this cell encourages new births nearby
    this.vigor = 0;
  }

  arise() {
    this.present = true;
    this.drifting = false;
    this.breaths = PI;

    this.vigor = 1;   // freshly born cells are “fertile”
  }

  rest() {
    this.present = false;
    this.drifting = false;
    this.presence = 0;
    this.echo = 0;
    this.vigor = 0;   // fully reset when resting
  }

  drift() {
    this.drifting = true;
    this.echo = this.presence;
    this.vigor = 0;   // drifting cells no longer promote new births
  }

  moment() {
    if (this.present) {
      // breathing brightness
      this.presence = (cos(this.breaths) * 0.5 + 0.5) * 255;
      this.breaths += this.cadence;

      // soft random drifting
      if (this.breaths >= TWO_PI) {
        this.breaths = 0;
        if (random() < 0.05) {
          this.drift();
        }
      }

      // newly born cells slowly lose their extra “fertility”
      this.vigor *= 0.97; // tune: closer to 1 = slower decay
    }

    if (this.drifting) {
      this.echo -= 5; // fade out speed
      if (this.echo <= 0) {
        this.echo = 0;
        this.drifting = false;
        this.rest();
      }
    }
  }

  // intensityScale is a 0..1 factor from Z that controls how dark cells can get
  reveal(x, y, size, intensityScale = 1) {
    intensityScale = constrain(intensityScale, 0, 1);

    if (this.drifting) {
      fill(0, this.echo * intensityScale);
    } else if (this.present) {
      fill(0, this.presence * intensityScale);
    } else {
      fill(240, 233, 213);
    }

    noStroke();
    square(x, y, size);
  }
}
