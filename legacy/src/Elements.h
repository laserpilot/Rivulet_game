#pragma once

#include "ofMain.h"
#include "ofxiOS.h"
#include "ofxiOSExtras.h"
#include "ofxTween.h"


class Player{
    
    //just a data container
    
    public:
    
    void setup(){
        runScore = 0;
        bonusCount = 0;
        totalScore = 0;
        health = 1000;
        radius = 50;
        finger[0] = ofPoint(500,500);
        finger[1] = ofPoint(700,500);
        level = 0;
        highScore = 0;
    }
    
    //GETTERS
    int getRunScore(){
        return runScore;
    }
    int getTotalScore(){
        return totalScore;
    }
    int getHealth(){
        return health;
    };
    int getRadius(){
        return radius;
    };
    int getFingCount(){
        return fingCount;
    };
    ofPoint getFinger1( ){
        return finger[0];
    }
    ofPoint getFinger2( ){
        return finger[1];
    }
    int getLevel(){
        return level;
    }
    int getHighScore(){
        return highScore;
    }
    int getBonusCount(){
        return bonusCount;
    }
    
    //SETTERS
    void setRunScore(int _runScore){
        runScore=_runScore;
    }
    void setHighScore(int _highScore){
        highScore=_highScore;
    }
    void setHealth(int _health){
        health=_health;
    }
    void setRadius(int _radius){
        radius = _radius;
    }
    void setFingerPos(ofPoint finger1, ofPoint finger2){
        finger[0] = finger1;
        finger[1] = finger2;
    }
    void setFingCount(int _fingCount){
        fingCount = _fingCount;
    }
    void setLevel(int _level){
        level = _level;
    }
    void setBonusCount(int _bonusCount){
        bonusCount = _bonusCount;
    }
    void setTotalScore(int _totalScore){
        totalScore = _totalScore;
    }
    
    private:
    int runScore;
    int bonusCount;
    int totalScore;
    int health;
    int radius;
    int fingCount;
    int level;
    int highScore;
    ofPoint finger[2];
    
    
};

class Enemy{
private:

    int size;
    int velocity;
    int oscillateWidth;
    int oscillateSpeed;
    ofPoint loc;
    bool isAlive;
    
public:
    
    void setup(){
        size = 50;
        velocity = ofRandom(5,10);
        oscillateWidth = ofRandom(3,20);
        oscillateSpeed = ofRandom(5,20);
        isAlive = true;
        loc = ofPoint(ofRandom(400,1000), ofRandom(0,-500));
    }
    
    void update(){
        loc.y = loc.y + velocity;
        loc.x = loc.x + oscillateWidth*sin(oscillateSpeed*ofGetElapsedTimef());
        
        
        //is it off the screen
        if (loc.y > ofGetHeight() +size) {
            setup();
        }
        
        //Has it collided with the player?
        //check this for how to think about that problem
        //http://www.metanetsoftware.com/technique/tutorialA.html
        
        
    }
    
    
    ofPoint getLoc(){
        return loc;
    }
    
    int getSize(){
        return size;
    }
    
    void setLoc(int x, int y){
        loc.x = x;
        loc.y = y;
    }
    
    void setLoc(ofPoint pt){
        loc=pt;
    }
    
    
};

class Elements : public ofxiOSApp {
    
public:
    
    void setup(ofVec2f _screenScaleFactor);
    
    
    void update(ofPoint finger1, ofPoint finger2, int _fingCount, int _score, int _health, bool _leftHit, bool _rightHit, bool _leftSafe, bool _rightSafe, int _curLevel, int _highScore, int _bonusCount, float _currentBonusProgress);
    
    void setTotalScore(int totalScore, bool isNewHighScore); //from gamelogic
    void setFingerLiftPenalty(bool _penaltyBangForFingerLift); //from gamelogic
    
    void updatePlayer();
    void updateEnemy();
    
    void draw();
    void setCurrentMode(int _mode); //0=easy, 1= normal, 2= hard
    void setGameStarted(bool didGameStart);
    
    void setCountdown(bool _isCountingDown, float countDownTimer);
    void setTriangleColor(ofColor _color);
    
private:
    
    ofVec2f sSF; //Screen Scale Factor for different resolutions
    
    ofTrueTypeFont scoreFont;
    ofTrueTypeFont scoreFontTotalScore;
    ofTrueTypeFont scoreFontBig;
    ofTrueTypeFont scoreFontSmall;
    ofTrueTypeFont scoreFontTiny;
    ofTrueTypeFont bonusFontBig;
    ofTrueTypeFont bonusFontSmall;
    
    ofColor triangleColor;
    
    ofImage startImage;
    ofImage startImageBG;
    ofImage easyBoxImg;
    ofImage normalBoxImg;
    ofImage hardBoxImg;
    
    ofImage playerTriangleRight;
    ofImage playerTriangleLeft;
    ofImage playerShadow;
    
    ofImage gameplayGradient;
    
    Player player;
    Enemy mainEnemy;
    
    int totalScore;
    bool isNewHighScore;
    
    bool isHittingRight;
    bool isHittingLeft;
    bool isLeftInSafe;
    float leftSafeCounter;
    bool isRightInSafe;
    float rightSafeCounter;
    
    float shakeAmplitude;
    
    void drawPlayer();
    void drawEnemy();
    void drawGui();
    void drawStartScreen();
    void drawGameplayGui();
    void drawCountdownScreen();
    void drawGameOverScreen();
    
    bool isCountingDown;
    float countDownTimer;
    
    bool gameJustStarted;
    int currentMode;
    
    float currentBonusProgress;
    
    string addCommasToNumber(int _val);
    
    int prevBonusCount;
    ofxTween bonusDisplayTweenUp;
    ofxTween bonusDisplayTweenDown;
    
    ofxTween fingerPenaltyTweenUp;
    ofxTween fingerPenaltyTweenDown;
    
    ofxTween displayTotalScoreTween;
    bool displayScoreTweenBang;

    
    ofxEasingCubic easingQuart;

    
};



