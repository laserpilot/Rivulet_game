#pragma once

#include "ofMain.h"
#include "ofxiOS.h"
#include "ofxiOSExtras.h"
#include "ofxXmlSettings.h"
#include "ofxGameCenter.h"

class GameLogic : public ofxiOSApp {
	
        //This is for game logic and management of the start screen
    public:
    
        void setup(ofVec2f _screenScaleFactor);

        void resetGame();
        
        void update(ofPoint finger1, ofPoint finger2, int fingCount);
        
        void updateScore();
        void updateHealth();
        void updateLevel();
    
        void checkWallCollision(ofPoint playerPt, ofPolyline safePoly, ofPolyline wallPoly, bool leftSide); //needs to be inside safe, but outside of wall
        void checkEnemyCollision(ofPoint enemyPt, ofPoint playerRight, ofPoint playerLeft); //need to make a polyline with these points
    
        void externalRestartGame();

    
    //void draw();
        void drawDebugGameLogic();
    
        void touchDown(ofTouchEventArgs & touch);
        void touchMoved(ofTouchEventArgs & touch);
        void touchUp(ofTouchEventArgs & touch);
        void touchDoubleTap(ofTouchEventArgs & touch);
        void touchCancelled(ofTouchEventArgs & touch);
    
    //getters
        bool getLeftWallHit();
        bool getRightWallHit();
        
        bool getLeftInSafe();
        bool getRightInSafe();
        
        bool getEnemyHit();
        bool getIsCountingDown();
        float getCountdownTimer();
        
        int getRunScore();
        int getTotalScore();
        bool getIsNewHighScore();
        int getHighscore();
        int getShipHealth();
        int getLevel();
        bool getGameOver();
        bool getGameJustStarted();
        bool getIsPlaying();
        int getGameMode();
        void setGameMode(int _currentMode);
        int getBonusCount();
        bool getFingerLiftPenalty();
        float getCurrentBonusProgress();
    
    void setShowingInfo(bool _currentlyShowingInfo);
    
    
    private:
        ofVec2f sSF; //Screen Scale Factor for different resolutions
    
        ofRectangle easyModeBox;
        ofRectangle normalModeBox;
        ofRectangle hardModeBox;
        ofRectangle startBox;
    
        bool currentlyShowingInfo; //ugly pass from ofApp - logic to make sure you can't start a game if you're looking at the info screen
    
    
        enum gameMode {EASYMODE,NORMALMODE,HARDMODE};
        gameMode currentGameMode;
    
 

        bool leftWallHit; //is pt inside the poly walls
        bool rightWallHit;
        bool leftInSafe; //is pt inside the poly walls
        bool rightInSafe;
        
        bool enemyHit;
    
        int runScore; //score for the run, without bonuses
        int totalScore; //score for the run plus bonuses
        bool isNewHighScore; //flag if the score is a new high score
    
        int easyHighScore;
        int normalHighScore;
        int hardHighScore;
        int scoreIncrement;
        int enemyHitPenalty;
        float hitPenalty;
        float shipHealth;
        float hitTimer;
        float timeBtwnHits; //a dampener so the hit penality doesn't happen every frame
    
        int level;
    
        bool isPlaying;
        bool gameOver;
        bool gameJustStarted;
        bool isCountingDown;
        float countDownTimer;
  
        ofxXmlSettings highScoreList;
    
    bool fingLiftTimerStart;
    bool fingerLiftBang;
    float fingLiftTimer; //how long have fingers been lifted
    float fingLiftTimeForLift; //how long can they be lifted before there is a penalty
    
    //bool bonusTimerStart;
    //bool bonusCompleted;
    //float bonusTimer;
    //float bonusTimerAmount; //how long do you have to stay in safe for a consecutive amount to get a bonus?
    int bonusCounter;
    int amountForBonus;
    int bonusAchievedTotal;
    int bonusScoreAmount; // amount for each bonus
    
    ofxGameCenter gameCenter;
    
    //Lazy River: Quadruple health, less damage, half speed - goes on forever
    //Radiant Rivulets: Normal Speed, Normal Health
    //Rushing  Rapids: High Speed, 2 hit kill

};


