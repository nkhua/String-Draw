#include <cassert>
#include <iostream>
#include "../firmware/FourServoUsbTest/FourServoUsbTest.ino"

void command(char ch) {
  Serial.incoming = std::string(1, ch);
  loop();
}

int main() {
  setup();
  command('?');
  assert(Serial.reply == "FOUR1" && !running);

  command('G');
  assert(running && mode == Cycle);
  for (const auto &motor : motors) assert(motor.on && motor.pulse == 1500);
  nowMs += 500;
  command('K');
  nowMs += 500;
  command('K');
  assert(step == 1);
  for (const auto &motor : motors) assert(motor.pulse == 1700);

  nowMs += 751;
  loop();
  assert(!running);
  for (const auto &motor : motors) assert(!motor.on);

  command('R');
  assert(running && mode == MirroredReference);
  while (referencePulse > clockwiseReference) {
    nowMs += 30;
    command('K');
  }
  assert(motors[0].pulse == 1700 && motors[1].pulse == 1300);
  assert(motors[2].pulse == 1700 && motors[3].pulse == 1300);
  command('S');
  assert(!running && Serial.reply == "OFF");
  std::cout << "Four-servo USB bench test passed\n";
}
