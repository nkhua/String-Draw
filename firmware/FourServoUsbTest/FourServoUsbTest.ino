#include <Servo.h>

// Standalone bench test for A, B, C, D. D2 is unused.
const byte pins[] = {3, 5, 6, 9};
const byte count = sizeof(pins) / sizeof(pins[0]);
Servo motors[count];
const int pulses[] = {1500, 1700, 1500, 1300, 1500};
const unsigned long durations[] = {1000, 3000, 1000, 3000, 1000};
const byte stepCount = sizeof(pulses) / sizeof(pulses[0]);
const int clockwiseReference = 1300; // Lowest pulse verified on all four.
bool running = false;
enum TestMode { Cycle, Neutral, ClockwiseReference, MirroredReference, ReverseMirror };
TestMode mode = Neutral;
int referencePulse = 1500;
byte step = 0;
unsigned long stepStarted, lastKeepalive;

void stopTest() {
  if (running) {
    for (byte i = 0; i < count; i++) {
      motors[i].detach();
      digitalWrite(pins[i], LOW);
    }
  }
  running = false;
}

void applyStep() {
  for (Servo &motor : motors) motor.writeMicroseconds(pulses[step]);
  Serial.println(pulses[step]);
}

void setup() {
  Serial.begin(115200);
}

void loop() {
  const unsigned long now = millis();
  if (running && now - lastKeepalive > 750UL) stopTest();

  if (Serial.available()) {
    const int lastCommand = Serial.read();
    switch (lastCommand) {
      case '?':
        Serial.println("FOUR1");
        break;
      case 'G':
      case 'N':
      case 'L':
      case 'R':
      case 'T':
        if (running) break;
        if (lastCommand == 'G') mode = Cycle;
        if (lastCommand == 'N') mode = Neutral;
        if (lastCommand == 'L') mode = ClockwiseReference;
        if (lastCommand == 'R') mode = MirroredReference;
        if (lastCommand == 'T') mode = ReverseMirror;
        referencePulse = pulses[0];
        for (byte i = 0; i < count; i++) {
          motors[i].writeMicroseconds(pulses[0]);
          motors[i].attach(pins[i], 1000, 2000);
        }
        step = 0;
        stepStarted = lastKeepalive = now;
        running = true;
        if (mode == Cycle) Serial.println("STARTED");
        if (mode == Neutral) Serial.println("NEUTRAL");
        if (mode == ClockwiseReference) Serial.println("CLOCKWISE");
        if (mode == MirroredReference) Serial.println("MIRRORED");
        if (mode == ReverseMirror) Serial.println("REVERSE");
        applyStep();
        break;
      case 'K':
        if (running) lastKeepalive = now;
        break;
      case 'S':
        stopTest();
        Serial.println("OFF");
        break;
    }
  }

  if (running && (mode == ClockwiseReference || mode == MirroredReference || mode == ReverseMirror) &&
      referencePulse > clockwiseReference && now - stepStarted >= 30UL) {
    stepStarted = now;
    referencePulse -= 5;
    for (byte i = 0; i < count; i++) {
      const bool upperPulse = (mode == MirroredReference && i % 2 == 0) ||
                              (mode == ReverseMirror && i % 2 != 0);
      const int pulse = upperPulse ? 2 * pulses[0] - referencePulse : referencePulse;
      motors[i].writeMicroseconds(pulse);
    }
    if (referencePulse == clockwiseReference) {
      if (mode == MirroredReference) Serial.println("1700 1300 1700 1300");
      else if (mode == ReverseMirror) Serial.println("1300 1700 1300 1700");
      else Serial.println(referencePulse);
    }
  }
  if (running && mode == Cycle && now - stepStarted >= durations[step]) {
    stepStarted = now;
    step = (step + 1) % stepCount;
    if (step == 0) Serial.println("CYCLE");
    applyStep();
  }
}
