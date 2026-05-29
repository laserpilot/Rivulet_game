#include "GameLogic.h"
//#import <AudioToolbox/AudioToolbox.h>

//--------------------------------------------------------------
void GameLogic::setup(ofVec2f _screenScaleFactor){
        sSF = _screenScaleFactor;
    
    resetGame();
    enemyHitPenalty = 5;
    hitPenalty = 2;
    scoreIncrement = 1000; //increment points every frame
    hitTimer=0;
    gameOver = false;
    gameJustStarted = true;
    highScoreList.loadFile(ofxiOSGetDocumentsDirectory() + "HighScores.xml");
    normalHighScore = highScoreList.getValue("NORMALHIGHSCORE", -1);
    easyHighScore = highScoreList.getValue("EASYHIGHSCORE", -1);
    hardHighScore = highScoreList.getValue("HARDHIGHSCORE", -1);
    cout<<"LOADED NORMAL HIGH SCORE: " << normalHighScore <<endl;
    cout<<"LOADED EASY HIGH SCORE: " << easyHighScore <<endl;
    cout<<"LOADED HARD HIGH SCORE: " << hardHighScore <<endl;
    
    ofRegisterTouchEvents(this);
    currentGameMode = NORMALMODE;
    
    startBox.set(340*sSF.x, 390*sSF.y, 460*sSF.x, 190*sSF.y);
    easyModeBox.set(340*sSF.x, 220*sSF.y, 140*sSF.x, 140*sSF.y);
    normalModeBox.set(500*sSF.x, 220*sSF.y, 140*sSF.x, 140*sSF.y);
    hardModeBox.set(655*sSF.x, 220*sSF.y, 140*sSF.x, 140*sSF.y);
    timeBtwnHits = 0.1;
    
    isPlaying = false;
    
    fingLiftTimer = 0;
    fingLiftTimeForLift = 1.5; //how long are fingers allowed to be lifted before there is a penalty
    bonusCounter =0;
    amountForBonus = 300;
    bonusAchievedTotal = 0;
    fingerLiftBang = false;
    
    gameCenter.setup();
    gameCenter.authenticateGameCenter();

}

//--------------------------------------------------------------
void GameLogic::resetGame(){
    
    if (currentGameMode==NORMALMODE) {
        runScore = 0;
        totalScore = 0;
        shipHealth = 100;
        enemyHit = false;
        leftInSafe = rightInSafe = false;
        rightWallHit = leftWallHit = true;
        scoreIncrement = 100;
        level = 0;
        hitTimer = 0;
        hitPenalty = 2;
        gameOver = false;
        isCountingDown = false;
        countDownTimer = 0;
        timeBtwnHits = 0.1;
        fingLiftTimeForLift = 2; //how long are fingers allowed to be lifted before there is a penalty
        fingLiftTimerStart = true;
        bonusCounter = 0;
        amountForBonus = 300;
        bonusAchievedTotal = 0;
        bonusScoreAmount = 10000;
        isNewHighScore = false;
    }else if(currentGameMode ==EASYMODE){
        runScore = 0;
        totalScore = 0;
        shipHealth = 100;
        enemyHit = false;
        leftInSafe = rightInSafe = false;
        rightWallHit = leftWallHit = true;
        scoreIncrement = 100;
        level = 0;
        hitTimer = 0;
        hitPenalty = 0.65; //lets just take health at 25% of the rate we normally would - don't actually give them 4x health
        gameOver = false;
        isCountingDown = false;
        countDownTimer = 0;
        timeBtwnHits = 0.2;
        fingLiftTimeForLift = 3; //how long are fingers allowed to be lifted before there is a penalty
        fingLiftTimerStart = true;
        bonusCounter = 0;
        amountForBonus = 700;
        bonusAchievedTotal = 0;
        bonusScoreAmount = 10000;
        isNewHighScore = false;
    }else if(currentGameMode==HARDMODE){
        runScore = 0;
        totalScore = 0;
        shipHealth = 100;
        enemyHit = false;
        leftInSafe = rightInSafe = false;
        rightWallHit = leftWallHit = true;
        scoreIncrement = 150;
        level = 0;
        hitTimer = 0;
        hitPenalty = 50;
        gameOver = false;
        isCountingDown = false;
        countDownTimer = 0;
        timeBtwnHits = 1.0;
        fingLiftTimeForLift = 2; //how long are fingers allowed to be lifted before there is a penalty
        fingLiftTimerStart = true;
        bonusCounter = 0;
        amountForBonus = 300;
        bonusAchievedTotal = 0;
        bonusScoreAmount = 10000;
        isNewHighScore = false;
    }
}

//--------------------------------------------------------------
void GameLogic::update(ofPoint finger1, ofPoint finger2, int fingCount){
    
    if (!isCountingDown) {
        
        if (!gameJustStarted) {
            isPlaying = true;
        }
        //don't do any scoring or health if the countdown is showing
        if ((leftInSafe && rightInSafe) && (!leftWallHit && !rightWallHit) && !gameOver) {
            //Logic for getting a bonus for staying in the safe zone for a consecutive amount of time
            bonusCounter = bonusCounter +1;
            if (bonusCounter>=amountForBonus) {
                bonusAchievedTotal++;
                bonusCounter = 0;
            }
            bonusCounter = ofClamp(bonusCounter, 0,amountForBonus);
            
            updateScore();
        }else{
            bonusCounter = bonusCounter-2;
            bonusCounter = ofClamp(bonusCounter, 0,300);
        }
        
        if (leftWallHit || rightWallHit) {
            updateHealth();
        }
        
       
        
        if (fingCount<2 && isPlaying) {
            if (fingLiftTimerStart) {
                fingLiftTimerStart = false;
                fingLiftTimer = ofGetElapsedTimef();
                //cout<<"Finger Lifted! : "<<fingLiftTimer<<endl;
            }
            if (fingLiftTimer+fingLiftTimeForLift<ofGetElapsedTimef()) { //if the fingers have been lifted for
                    //Removing penalty for lifting fingers and testing gameplay
                    updateHealth();
                    fingLiftTimer = ofGetElapsedTimef();
                fingerLiftBang = true;
                    //cout<<"Finger Lift Penalty! : "<<fingLiftTimer<<endl;
            }else{
                fingerLiftBang = false;
            }
        }else{
            //in some cases, this wouldnt set timer start beforehand, and you would get dinged for lifting fingers at the beginning of the game
            fingLiftTimerStart = true;
            fingerLiftBang = false;
        }
        

        
        if (shipHealth<=0 && gameOver==false) {
            gameOver = true;
            isPlaying = false;
            //isNewHighScore = false;
            
            if (currentGameMode==EASYMODE) {
                //9111111111111111111
                gameCenter.reportScore(getTotalScore(), "Rivulet_iPhone_Easy_Highscore");
            }else if(currentGameMode==NORMALMODE){
                gameCenter.reportScore(getTotalScore(), "Rivulet_iPhone_Normal_Highscore");
            }else if(currentGameMode==HARDMODE){
                gameCenter.reportScore(getTotalScore(), "Rivulet_iPhone_Hard_Highscore");
            }
            
            if (getTotalScore()>easyHighScore && currentGameMode==EASYMODE) {
                easyHighScore = getTotalScore();
                highScoreList.setValue("EASYHIGHSCORE", easyHighScore);
                highScoreList.saveFile( ofxiOSGetDocumentsDirectory() + "HighScores.xml" );
                cout<<"SAVED NEW EASY HIGH SCORE: " << easyHighScore <<endl;
                isNewHighScore = true;
            }else if(getTotalScore()>normalHighScore&& currentGameMode==NORMALMODE){
                normalHighScore = getTotalScore();
                highScoreList.setValue("NORMALHIGHSCORE", normalHighScore);
                highScoreList.saveFile( ofxiOSGetDocumentsDirectory() + "HighScores.xml" );
                cout<<"SAVED NEW NORMAL HIGH SCORE: " << normalHighScore <<endl;
                isNewHighScore = true;
            }else if(getTotalScore()>hardHighScore&& currentGameMode==HARDMODE){
                hardHighScore = getTotalScore();
                highScoreList.setValue("HARDHIGHSCORE", hardHighScore);
                highScoreList.saveFile( ofxiOSGetDocumentsDirectory() + "HighScores.xml" );
                cout<<"SAVED NEW NORMAL HARD SCORE: " << hardHighScore <<endl;
                isNewHighScore = true;
            }
        }
        
    }else{
        //Is counting down

    }
    

    if (!gameOver) {
        updateLevel();
    }
    
    if (isCountingDown || gameOver) {
        isPlaying = false;
    }
    
    if ((countDownTimer+3)<ofGetElapsedTimef()) {
        isCountingDown = false;
    }

    
}
//--------------------------------------------------------------
void GameLogic::drawDebugGameLogic(){
    ofPushStyle();
    ofFill();
    ofSetColor(255, 255, 0,127);
    ofDrawRectangle(startBox);
    ofSetColor(0, 255, 0,127);
    ofDrawRectangle(easyModeBox);
    ofSetColor(0, 0, 255,127);
    ofDrawRectangle(normalModeBox);
    ofSetColor(255, 0, 0,127);
    ofDrawRectangle(hardModeBox);
    //ofSetColor(255, 0, 160,127);
    //ofDrawRectangle(infoBox);
    
    ofSetColor(200);
    for (int x=0; x<ofGetWidth(); x=x+50) {
        ofDrawLine(x, 0, x, ofGetHeight());
    }
    for (int y=0; y<ofGetHeight(); y=y+50) {
        ofDrawLine(0,y,ofGetWidth(),y);
    }
    ofPopStyle();
}

//--------------------------------------------------------------
void GameLogic::updateLevel(){

    int levelIncrement; //number of points needed to increment the current level to the next
    

    if (runScore<30000) {
            level=0;

    }else{
        if(currentGameMode==EASYMODE){
            levelIncrement=104000; //increment levels slower on easy mode
        }else{
            levelIncrement=52000;
        }
        
        level = (int)(runScore+24000)/levelIncrement;
    }
    
}

//--------------------------------------------------------------
void GameLogic::updateScore(){
    if(gameOver==false){
        scoreIncrement = 100;//+level*10;
        runScore = runScore+scoreIncrement;
    }
}

//--------------------------------------------------------------
void GameLogic::updateHealth(){
    if ((hitTimer+timeBtwnHits)<ofGetElapsedTimef()) {
        hitTimer = ofGetElapsedTimef();
        shipHealth = shipHealth-hitPenalty; //uncommented for infinite health
    }

    
}

//--------------------------------------------------------------
void GameLogic::checkWallCollision(ofPoint playerPt, ofPolyline safePoly, ofPolyline wallPoly, bool leftSide){
    
    
    //check the left side ------------
    if(leftSide && safePoly.size()>10 && wallPoly.size() >10){
        if (ofPolyline::inside(playerPt, safePoly) && !ofPolyline::inside(playerPt,wallPoly)) {
            //left safe
            leftInSafe = true;
                   //cout<<"LEFT SAFE"<<endl;
        }else{
            leftInSafe = false;
       
        }
        
        if (ofPolyline::inside(playerPt,wallPoly) || playerPt.x<0) {
            leftWallHit = true;
            //Need a switch for vibration so user can disable..
            //AudioServicesPlayAlertSoundWithCompletion(kSystemSoundID_Vibrate, nil);
        }else{
            leftWallHit = false;
        }
    }
    
    //check  right side --------------
    if(!leftSide && safePoly.size()>10 && wallPoly.size() >10 ){
        if (ofPolyline::inside(playerPt, safePoly) && !ofPolyline::inside(playerPt,wallPoly)) {
            //right safe
            rightInSafe = true;
            //cout<<"RIGHT SAFE"<<endl;
        }else{
            rightInSafe = false;
        }
        
        if (ofPolyline::inside(playerPt,wallPoly) || playerPt.x>ofGetWidth()) {
            rightWallHit = true;
            //Need a switch for Vibration so user can disable..
            //AudioServicesPlayAlertSoundWithCompletion(kSystemSoundID_Vibrate, nil);
        }else{
            rightWallHit = false;
        }
    }
    
    /*
     //DEBUG
    ofSetColor(ofColor::orange);
    safePoly.draw();
    ofSetColor(ofColor::yellow);
    wallPoly.draw();
    
    cout<<playerPt<<endl;
    ofSetColor(ofColor::green);
    ofDrawCircle(playerPt, 30);
     */
    
}

//--------------------------------------------------------------
void GameLogic::checkEnemyCollision(ofPoint enemyPt, ofPoint playerRight, ofPoint playerLeft){
    //Nothing yet...
    
}

//--------------------------------------------------------------
bool GameLogic::getLeftWallHit(){
    return leftWallHit;
}

//--------------------------------------------------------------
bool GameLogic::getRightWallHit(){
    return rightWallHit;
}

//--------------------------------------------------------------
bool GameLogic::getLeftInSafe(){
    return leftInSafe;
}

//--------------------------------------------------------------
bool GameLogic::getRightInSafe(){
    return rightInSafe;
}

//--------------------------------------------------------------
bool GameLogic::getEnemyHit(){
    return enemyHit;
}
//--------------------------------------------------------------
int GameLogic::getRunScore(){
    return runScore;
}
//--------------------------------------------------------------
int GameLogic::getTotalScore(){
    int totalScore = runScore + bonusAchievedTotal* bonusScoreAmount;
    return totalScore;
}

//--------------------------------------------------------------
int GameLogic::getShipHealth(){
    return shipHealth;
}
//--------------------------------------------------------------
int GameLogic::getLevel(){
    return level;
}
//--------------------------------------------------------------

bool GameLogic::getIsPlaying(){
    return isPlaying;
}
//--------------------------------------------------------------
bool GameLogic::getGameOver(){
    return gameOver;
}
//--------------------------------------------------------------

bool GameLogic::getGameJustStarted(){
    return gameJustStarted;
}
//--------------------------------------------------------------

bool GameLogic::getIsCountingDown(){
    return isCountingDown;
}
//--------------------------------------------------------------

float GameLogic::getCountdownTimer(){
    return countDownTimer;
}
//--------------------------------------------------------------

int GameLogic::getHighscore(){
    int highScore;
    if(currentGameMode==EASYMODE){
        highScore = easyHighScore;
    }else if(currentGameMode==NORMALMODE){
        highScore = normalHighScore;
    }else if(currentGameMode==HARDMODE){
        highScore = hardHighScore;
    }
    return highScore;
}
//--------------------------------------------------------------
int GameLogic::getGameMode(){
    return (int)currentGameMode;
}
//--------------------------------------------------------------
int GameLogic::getBonusCount(){
    return bonusAchievedTotal;
}
//--------------------------------------------------------------
bool GameLogic::getIsNewHighScore(){
    return isNewHighScore;
}
//--------------------------------------------------------------
float GameLogic::getCurrentBonusProgress(){
    
    float currentBonusProgress = (float)bonusCounter/amountForBonus;
    currentBonusProgress = ofClamp(currentBonusProgress, 0,1);
    return currentBonusProgress;
}
//--------------------------------------------------------------
bool GameLogic::getFingerLiftPenalty(){
    return fingerLiftBang; //this should be an event
}
//--------------------------------------------------------------
void GameLogic::externalRestartGame(){
    
    //this should only be called from ofApp, not internally...messy i know, just deal with it :P
    //its the same thing that happens when you go back to start after game over
    gameJustStarted = true;
    gameOver = false;
    resetGame();
    isPlaying = false;
}

void GameLogic::touchDown(ofTouchEventArgs & touch){}
void GameLogic::touchMoved(ofTouchEventArgs & touch){}
void GameLogic::touchUp(ofTouchEventArgs & touch){
    if (touch.id==0) {
        if (gameJustStarted && easyModeBox.inside(touch.x, touch.y)) {
            currentGameMode = EASYMODE;
        }
        
        if (gameJustStarted && normalModeBox.inside(touch.x, touch.y)) {
            currentGameMode = NORMALMODE;
        }
        
        if (gameJustStarted && hardModeBox.inside(touch.x, touch.y)) {
            currentGameMode = HARDMODE;
        }
    }
}
void GameLogic::touchDoubleTap(ofTouchEventArgs & touch){
    
    
    if (touch.id==0 || touch.id==1) {
        
        //Start Menu button press
        if (gameJustStarted && startBox.inside(touch.x, touch.y) && !currentlyShowingInfo) {
            gameJustStarted = false;
            resetGame();
            isCountingDown = true;
            countDownTimer=ofGetElapsedTimef();
            isPlaying = true;
        }
        
        //Game Over button press
        if (gameOver && !currentlyShowingInfo) { //can only tap start with one finger
            gameJustStarted = true;
            resetGame();
            gameOver = false;
            //isCountingDown = true;
            //countDownTimer=ofGetElapsedTimef();
            isPlaying = false;
        }
    }
}
void GameLogic::touchCancelled(ofTouchEventArgs & touch){}

void GameLogic::setShowingInfo(bool _currentlyShowingInfo){
    currentlyShowingInfo = _currentlyShowingInfo;
}





