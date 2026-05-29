#pragma once

#include "ofMain.h"
#include "ofxiOS.h"
#include "ofxiOSExtras.h"
#include "Environment.h"
#include "ofxGui.h"
#include "GameLogic.h"
#include "Elements.h"
#include "ofxXmlSettings.h"



class ofApp : public ofxiOSApp {
	
    public:
        void setup();
        void update();
        void draw();
        void exit();
	
        void touchDown(ofTouchEventArgs & touch);
        void touchMoved(ofTouchEventArgs & touch);
        void touchUp(ofTouchEventArgs & touch);
        void touchDoubleTap(ofTouchEventArgs & touch);
        void touchCancelled(ofTouchEventArgs & touch);

        void lostFocus();
        void gotFocus();
        void gotMemoryWarning();
        void deviceOrientationChanged(int newOrientation);
    void getScreenScaleFactor();
    
    Environment env;
    
    ofPoint finger[2];
    ofPoint leftFinger;
    ofPoint rightFinger;
    
    
    
    int touchNum;
    
    ofxPanel gui;
    
    ofParameter <float> noiseAmplitude;
    ofParameter <float> noiseAmount;
    ofParameter <int> wallSpeed;
    ofParameter <float> noiseStep;
    ofParameter<bool> dummySpacer;
    
    GameLogic logic;
    ofTrueTypeFont toggleFont;
    Elements gameElements;
    
    ofVec2f sSF;
    
    bool isMusicPlaying;
    bool isPaused;
    
    bool gameStarted;
    int prevBonusCount;
    
    ofRectangle pauseBox;
    ofRectangle unPauseBox;
    ofRectangle gameRestartBox;
    ofRectangle infoBox;
    ofRectangle musicToggleBox;
    bool showInfo;
    ofImage pauseImage;
    ofImage infoImage;
    
    ofxiOSSoundPlayer chordSound;
    ofxiOSSoundPlayer melodySound;
    ofxiOSSoundPlayer bonusSound[3];
    ofxiOSSoundPlayer errorSound[2];


    string debugTouchString;
    string debugTouchString2;
    string debugTouchString3;
    
    int touch0Down;
    int touch1Down;
    int touch2Down;
    
    ofxXmlSettings appSettingsXML;

    
};


