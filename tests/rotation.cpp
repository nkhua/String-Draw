#include <cassert>
#include <iostream>
#include "../firmware/RotationTest/RotationTest.ino"

void send(const std::string &cmd, const char *reply) {
  Serial.incoming=cmd+"\n";
  Serial.reply.clear();
  while(Serial.available()) loop();
  assert(Serial.reply==reply);
}
int main() {
  setup();
  assert(!motor.on);
  send("ROTATE","ERR");
  send("ROT?","ROT1");
  assert(!motor.on);
  send("ROTATE","OK");
  for(nowMs=0;nowMs<9000;nowMs+=100){
    send("POLL","OK");
    int expected=nowMs<1000?1500:nowMs<4000?1700:nowMs<5000?1500:nowMs<8000?1300:1500;
    assert(motor.on && motor.pulse==expected);
  }
  send("POLL","DONE");
  assert(!motor.on);
  send("ROTATE","ERR");
  send("ROT?","ROT1");
  send("ROTATE","OK");
  nowMs+=751;
  loop();
  assert(!motor.on);
  send("POLL","ERR");
  send("ROT?","ROT1");
  send("ROTATE","OK");
  send("STOP","OFF");
  assert(!motor.on);
  send("SWEEP","ERR");
  send("ROT?","ROT1");
  send("SWEEP","OK");
  int last=1500;
  for(int t=0;t<9000;t+=20){
    send("POLL","OK");
    assert(motor.on && abs(motor.pulse-last)<=5);
    assert(motor.pulse>=1000 && motor.pulse<=2000);
    if(t==2500) assert(motor.pulse==2000);
    if(t==6500) assert(motor.pulse==1000);
    if(t==8500) assert(motor.pulse==1500);
    last=motor.pulse;
    nowMs+=20;
  }
  send("POLL","DONE");
  assert(!motor.on);
  send("ROT?","ROT1");
  send("SWEEP","OK");
  send("STOP","OFF");
  assert(!motor.on);
  std::cout<<"Rotation test timing, stop and watchdog passed\n";
}
