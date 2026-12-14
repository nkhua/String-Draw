#include <Servo.h>
#include <math.h>

// A, B, C, D. Coordinates are in mm from the centre, with Y down.
const byte pins[] = {3, 5, 6, 9};
const int mirrorX[] = {1, -1, -1, 1};
const int mirrorY[] = {1, 1, -1, -1};
const byte enablePin = 2;
const float halfWidth = 91.6f, halfHeight = 143.75f, radius = 50.0f;
const float halfSide = 5.0f;
const float speed = 2.0f;  // mm/s
const unsigned long tickMs = 25;

// Signed angles from 1500 us, clockwise positive when viewed from above.
// These are estimates. Replace each entry with its measured angle for drawing.
const float at1300[] = {18, 18, 18, 18};
const float at1700[] = {-18, -18, -18, -18};

struct Point { float x, y; };
const Point home = {0, 0};
const Point corners[] = {
  {-halfSide, -halfSide}, {halfSide, -halfSide},
  {halfSide, halfSide}, {-halfSide, halfSide}
};
enum Phase { Idle, ToStart, WaitToDraw, Drawing, WaitToReturn, Returning };
Phase phase = Idle;
Servo servos[4];
float neutralAngle, cableLengthSquared;
Point from, to, position;
byte sideIndex;
unsigned int frame, frameCount;
unsigned long lastFrame;
const unsigned long pauseLimitMs = 60000;

bool writePoint(Point point) {
  int pulses[4];
  for (byte i = 0; i < 4; ++i) {
    const float x = halfWidth + mirrorX[i] * point.x;
    const float y = halfHeight + mirrorY[i] * point.y;
    const float distance = sqrt(x*x + y*y);
    const float cosine = (distance*distance + radius*radius - cableLengthSquared)
                         / (2.0f * distance * radius);
    if (fabs(cosine) > 1.0f) return false;

    const float angle = (atan2(y, x) - acos(cosine) - neutralAngle)
                        * RAD_TO_DEG * mirrorX[i] * mirrorY[i];
    const bool useLowPulse = angle * at1300[i] > 0;
    const float endpoint = useLowPulse ? at1300[i] : at1700[i];
    if (!isfinite(at1300[i]) || !isfinite(at1700[i]) ||
        fabs(endpoint) < 1 || at1300[i] * at1700[i] >= 0) return false;
    const float fraction = angle / endpoint;
    if (fraction > 0.9f) return false;
    pulses[i] = lround(1500 + (useLowPulse ? -200 : 200) * fraction);
  }
  for (byte i = 0; i < 4; ++i) servos[i].writeMicroseconds(pulses[i]);
  return true;
}

void stopOutputs() {
  for (byte i = 0; i < 4; ++i) {
    if (servos[i].attached()) servos[i].detach();
    digitalWrite(pins[i], LOW);
  }
  phase = Idle;
}

void startLeg(Point destination) {
  from = position;
  to = destination;
  const float dx = to.x - from.x, dy = to.y - from.y;
  const float frames = sqrt(dx*dx + dy*dy) * 1000.0f / (speed * tickMs);
  frameCount = max(1, int(ceil(frames)));
  frame = 0;
  lastFrame = millis();
}

void setup() {
  pinMode(enablePin, INPUT_PULLUP);
  Serial.begin(115200);
  neutralAngle = atan2(halfHeight, halfWidth) - HALF_PI;
  cableLengthSquared = halfWidth*halfWidth + halfHeight*halfHeight + radius*radius;
  Serial.println(F("With the pencil at home and raised, connect D2 to GND. Send g to move to start."));
}

void loop() {
  if (phase != Idle && digitalRead(enablePin) != LOW) {
    stopOutputs();
    Serial.println(F("D2 open. Outputs off. Re-centre before restarting."));
  }
  if (Serial.available()) {
    const char command = Serial.read();
    if (command == 's') {
      stopOutputs();
      Serial.println(F("Stopped. Re-centre before restarting."));
    } else if (command == 'g' && phase == Idle) {
      if (digitalRead(enablePin) != LOW) {
        Serial.println(F("Connect D2 to GND first."));
        return;
      }
      for (const Point &corner : corners) {
        if (!writePoint(corner)) {
          Serial.println(F("Square exceeds calibration. Check readings or reduce halfSide."));
          return;
        }
      }
      writePoint(home);
      for (byte i = 0; i < 4; ++i) servos[i].attach(pins[i], 1000, 2000);
      position = home;
      phase = ToStart;
      startLeg(corners[0]);
    } else if (command == 'd' && phase == WaitToDraw) {
      phase = Drawing;
      sideIndex = 1;
      startLeg(corners[sideIndex]);
    } else if (command == 'h' && phase == WaitToReturn) {
      phase = Returning;
      startLeg(home);
    }
  }

  const unsigned long now = millis();
  if (phase == WaitToDraw || phase == WaitToReturn) {
    if (now - lastFrame >= pauseLimitMs) {
      stopOutputs();
      Serial.println(F("Pause expired. Outputs off. Re-centre before restarting."));
    }
    return;
  }
  if (phase == Idle || now - lastFrame < tickMs) return;
  lastFrame = now;
  const float fraction = float(++frame) / frameCount;
  position = {from.x + (to.x-from.x)*fraction, from.y + (to.y-from.y)*fraction};
  if (!writePoint(position)) {
    stopOutputs();
    Serial.println(F("Target out of range. Outputs off."));
    return;
  }
  if (frame < frameCount) return;
  if (phase == ToStart) {
    phase = WaitToDraw;
    Serial.println(F("At first corner. Keep pencil raised for a dry run. Send d to trace."));
  } else if (phase == Drawing) {
    if (++sideIndex < 5) startLeg(corners[sideIndex % 4]);
    else {
      phase = WaitToReturn;
      Serial.println(F("Square complete. Raise the pencil, then send h to return home."));
    }
  } else {
    stopOutputs();
    Serial.println(F("Home. Outputs off."));
  }
}
