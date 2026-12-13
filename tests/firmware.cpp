#include <cassert>
#include <iostream>
#include "../firmware/StringDraw/StringDraw.ino"

void send(const std::string &command,const char *reply,unsigned long delay=22){
  nowMs+=delay;
  Serial.reply.clear();
  Serial.incoming=command+"\n";
  while(Serial.available()) loop();
  assert(Serial.reply==reply);
}
int main(){
  setup();
  assert(!active);
  send("SD?","SD1");
  send("ARM","ERR");
  jumper=LOW;
  send("M 1500 1500 1500 1500","ERR");
  send("TEST B","OK");
  assert(active==2 && motors[1].on && !motors[0].on);
  send("M 1500 1505 1500 1500","OK");
  send("M 1501 1505 1500 1500","ERR");
  assert(!active);
  send("ARM","OK");
  send("M 1505 1497 1498 1504","OK");
  assert(motors[0].pulse==1505);
  send("M 1506 1497 1498 1550","ERR");
  assert(!active && motors[0].pulse==1505);
  send("ARM","OK");
  send("M 1501 1501 1501 1501","ERR",3);
  send("ARM","OK");
  send("M 1501 14xx 1501 1501","ERR");
  send("ARM","OK");
  send("M 1500 1500 1500 1500 extra","ERR");
  send("ARM","OK");
  send(std::string(60,'x'),"ERR");
  send("ARM","OK");
  send("HOLD","OK",500);
  nowMs+=751;
  loop();
  assert(!active);
  send("ARM","OK");
  jumper=1;
  loop();
  assert(!active);
  jumper=LOW;
  send("ARM","OK");
  send("STOP","OFF");
  assert(!active);
  for (auto &m:motors) assert(!m.attached());
  std::cout << "Firmware protocol and interlock tests passed\n";
}
