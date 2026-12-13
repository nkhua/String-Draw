#include <Servo.h>

// Direct outputs on an Uno R3. A fitted D2-to-GND jumper is required.
// 115200 baud, LF-terminated ASCII. Never drive on boot or on USB open.
static const byte pins[4] = {3,5,6,9};
static const byte enablePin = 2;
Servo motors[4];
int previous[4];
byte active = 0;
unsigned long lastPacket = 0, lastMove = 0;
char buffer[40];
byte used = 0;
bool overflow = false;

void releaseAll() {
  for (byte i=0; i<4; ++i) {
    if (motors[i].attached()) motors[i].detach();
    digitalWrite(pins[i],LOW);
  }
  active=0;
}

void reject() {
  releaseAll();
  Serial.println("ERR");
}

void command(const char *line) {
  if (!strcmp(line,"STOP")) {
    releaseAll();
    Serial.println("OFF");
    return;
  }
  if (!strcmp(line,"SD?")) {
    releaseAll();
    Serial.println("SD1");
    return;
  }
  if (digitalRead(enablePin)!=LOW) return reject();
  const unsigned long now=millis();
  if (!active) {
    if (!strcmp(line,"ARM")) active=15;
    else if (strlen(line)==6 && !strncmp(line,"TEST ",5) && line[5]>='A' && line[5]<='D')
      active=1 << (line[5]-'A');
    else return reject();
    for (byte i=0; i<4; ++i) {
      previous[i]=1500;
      if (active & (1<<i)) {
        motors[i].writeMicroseconds(1500);
        motors[i].attach(pins[i],1000,2000);
        motors[i].writeMicroseconds(1500);
      }
    }
    lastMove=now;
  } else if (!strcmp(line,"HOLD")) {
    // Keep the current target during a manual pencil change.
  } else {
    if (strlen(line)!=21 || line[0]!='M' || now-lastMove<18) return reject();
    int target[4];
    for (byte i=0; i<4; ++i) {
      const char *field=line+1+5*i;
      if (*field!=' ') return reject();
      int value=0;
      for (byte k=1;k<=4;++k) {
        if (field[k]<'0' || field[k]>'9') return reject();
        value=value*10+(field[k]-'0');
      }
      if (value<1000 || value>2000 || abs(value-previous[i])>10 ||
          (!(active & (1<<i)) && value!=1500)) return reject();
      target[i]=value;
    }
    // Validate the entire frame before changing any output.
    for (byte i=0; i<4; ++i) {
      previous[i]=target[i];
      if (active & (1<<i)) motors[i].writeMicroseconds(target[i]);
    }
    lastMove=now;
  }
  lastPacket=now;
  Serial.println("OK");
}

void setup() {
  pinMode(enablePin,INPUT_PULLUP);
  Serial.begin(115200);
}

void loop() {
  if (active && (digitalRead(enablePin)!=LOW || millis()-lastPacket>750UL)) reject();
  if (Serial.available()) {
    int ch=Serial.read();
    if (ch=='\n') {
      buffer[used]=0;
      if (overflow) reject(); else command(buffer);
      used=0;
      overflow=false;
    } else if (ch<32 || ch>126 || used>=sizeof(buffer)-1) {
      overflow=true;
      if (active) releaseAll();
    } else if (!overflow) buffer[used++]=char(ch);
  }
}
