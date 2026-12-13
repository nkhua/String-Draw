#include <Servo.h>

Servo motor;

void setup() {
  motor.attach(3, 1000, 2000);
}

void loop() {
  motor.write(0);
  delay(3000);

  motor.write(90);
  delay(3000);

  motor.write(180);
  delay(3000);
}