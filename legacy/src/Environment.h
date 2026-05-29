#pragma once

#include "ofMain.h"
#include "ofxiOS.h"
#include "ofxiOSExtras.h"
#include "ofxTween.h"

class Environment : public ofxiOSApp {
	
    public:
        void setup(ofVec2f _screenScaleFactor);
        void update();
        void drawWalls(bool leftSafe, bool rightSafe, bool leftHit, bool rightHit);
    
        void drawRightWall(bool rightSafe, bool rightHit);
        void drawLeftWall(bool leftSafe, bool leftHit);
        void drawRightParallaxLines(int index);
        void drawLeftParallaxLines(int index);
    
        void setupWalls();
        void setWallSpeed(int _wallSpeed);
        void setNoiseAmt(float _noiseAmt);
        void setNoiseAmplitude(float _noiseAmt);
        void setNoiseStep(float _noiseStep);
        void setSafeWidth(int safeWidth);
        void setLevel(int _level);
    
        void setLevelValues(float _noiseAmt, float _noiseAmpl, float _speedAdv, float safeWidth, float rightOffset, float leftOffset);
    
        float smoothStepScale(float val, float min, float max); //takes in top and bottom, smooths transition, and scales back to those values
    
        void setCurrentMode(int gameMode);
    
        ofPolyline getLeftWall();
        ofPolyline getRightWall();
        ofPolyline getLeftSafe();
        ofPolyline getRightSafe();
    
        ofColor getLevelColor();
    

    
    private:
    
        ofVec2f sSF; //Screen Scale Factor for different resolutions
    
        int currentGameMode;
        int currentLevel; //from gamelogic via main app
        int prevLevel;
    
        void setLevelConditions();
        bool isNewLevel;
    
        float	*leftNoise;
        int		nLeftNoise;
        float   leftNoiseCursor;
        float	*rightNoise;
        int		nRightNoise;
        float   rightNoiseCursor;
        
        float noiseAmplitude;
        float noiseAmt;
        float noiseStep;
        float speedAdvance;
        
        float safeWidth;
        
        int trackCount;
        float trackInc;
    
        int numWalls; //how many?
        int wallNum; //which one?
    
        ofPolyline wallLineL, safeLineL;
        ofPolyline wallLineR, safeLineR;
    
        float rightHitCounter, leftHitCounter;
        float rightSafeCounter, leftSafeCounter;
        
        vector<ofMesh> rightSafeMesh, leftSafeMesh;
        ofMesh leftSafeBorderMesh, rightSafeBorderMesh;
        
        float rightOffsetX, leftOffsetX;
        
        ofxTween noiseAmtTween;
        ofxTween noiseAmplTween;
        ofxTween speedAdvTween;
        ofxTween safeWidthTween;
        ofxTween leftOffsetTween;
        ofxTween rightOffsetTween;
        ofxTween colorTween;
    
        bool normalDirection;
        
        ofxEasingQuart easingQuart;
        
        float shakeAmplitude;
        
        ofColor levelColor;
        ofColor newLevelColor;
        
        float hueCounter;
        
        float noiseBumpSmooth;
        
        bool chunkSample; //blocky river instead of smooth
        float chunkTimer;
        int chunkCounter;
        float currentLeftSideNoiseVal, currentRightSideNoiseVal;
    

};


