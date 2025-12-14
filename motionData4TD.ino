#include <Adafruit_CircuitPlayground.h>

void setup() {
  // put your setup code here, to run once:
  Serial.begin(9600);
  CircuitPlayground.begin();
}

void loop() {
  // board coords
  int x = CircuitPlayground.motionX();
  Serial.print(x);
  Serial.print(",");
  int y = CircuitPlayground.motionY();
  Serial.print(y);
  Serial.print(" ");
  int z = CircuitPlayground.motionZ();
  Serial.println(z);
  Serial.println(' ');

  //delay(200);
}
