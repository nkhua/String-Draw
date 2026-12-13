#include <cassert>
#include <iostream>
#include "../firmware/FourServoTest/FourServoTest.ino"

int main() {
  setup();
  loop();
  for (const auto &servo : servos) assert(!servo.on);
  jumper = LOW;
  loop();
  for (const auto &servo : servos) assert(!servo.on);
  jumper = HIGH;
  loop();
  jumper = LOW;
  loop();
  for (const auto &servo : servos) assert(!servo.on);
  assert(!ready);
  std::cout << "Four-servo jumper bench test passed\n";
}
