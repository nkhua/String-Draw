#include <Servo.h>

// A, B, C, D in clockwise order from the top left.
const byte servoPins[] = {3, 5, 6, 9};
const byte enablePin = 2;
const byte servoCount = sizeof(servoPins) / sizeof(servoPins[0]);
Servo servos[servoCount];

struct TestStep {
  int pulse;
  unsigned long durationMs;
};
const TestStep sequence[] = {
  {1500, 1000},
  {1700, 3000},
  {1500, 1000},
  {1300, 3000},
  {1500, 1000}
};

bool ready = false;

void setup() {
  pinMode(enablePin, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(enablePin) == HIGH) {
    ready = true;
    return;
  }
  if (!ready) return;
  delay(30);
  if (digitalRead(enablePin) != LOW) return;
  ready = false;

  for (byte i = 0; i < servoCount; i++) {
    servos[i].writeMicroseconds(1500);
    servos[i].attach(servoPins[i], 1000, 2000);
  }

  for (const TestStep &step : sequence) {
    if (digitalRead(enablePin) != LOW) break;
    for (Servo &servo : servos) servo.writeMicroseconds(step.pulse);
    const unsigned long start = millis();
    while (millis() - start < step.durationMs && digitalRead(enablePin) == LOW) {
      delay(2);
    }
  }

  for (byte i = 0; i < servoCount; i++) {
    servos[i].detach();
    digitalWrite(servoPins[i], LOW);
  }
}
