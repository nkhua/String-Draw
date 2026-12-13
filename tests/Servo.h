#pragma once
#include <cstdlib>
#include <cstring>
#include <string>

using byte=unsigned char;
const int INPUT_PULLUP=2,LOW=0,HIGH=1;
unsigned long nowMs=0;
int jumper=1;
unsigned long millis(){return nowMs;}
void delay(unsigned long ms){nowMs+=ms;}
void pinMode(byte,int){}
void digitalWrite(byte,int){}
int digitalRead(byte){return jumper;}
struct Servo {
  bool on=false;
  int pulse=0;
  void attach(int,int,int){on=true;}
  void detach(){on=false;}
  bool attached(){return on;}
  void writeMicroseconds(int value){pulse=value;}
};
struct MockSerial {
  std::string incoming,reply;
  void begin(int){}
  bool available(){return !incoming.empty();}
  int read(){int ch=incoming.front();incoming.erase(0,1);return ch;}
  void println(const char *text){reply=text;}
  void println(int value){reply=std::to_string(value);}
} Serial;
