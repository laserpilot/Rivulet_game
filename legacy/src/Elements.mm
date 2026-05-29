#include "Elements.h"

//--------------------------------------------------------------
void Elements::setup(ofVec2f _screenScaleFactor){
        sSF = _screenScaleFactor;
    player.setup();
    player.setRadius(player.getRadius()*sSF.x);
    scoreFontSmall.load("Lovelo Black.otf", 12);
    scoreFont.load("Lovelo Black.otf", 18);
    scoreFontTotalScore.load("Lovelo Black.otf", 27);
    scoreFontTiny.load("Lovelo Black.otf", 10);
    scoreFontBig.load("Lovelo Black.otf", 80);

    bonusFontSmall.load("Lovelo Line Bold.otf", 20);
    bonusFontBig.load("Lovelo Line Bold.otf", 48);
    
    //Need to load different image for 6plus
    startImage.load("RivuletMenuScreen_v2.png");
    playerTriangleRight.load("PlayerTriangleRight.png");
    playerTriangleLeft.load("PlayerTriangleLeft.png");
    playerShadow.load("PlayerShadow.png");
    
    
    startImageBG.load("RivuletMenuScreen_BG_v2.png");
    easyBoxImg.load("EasyBox.png");
    normalBoxImg.load("NormalBox.png");
    hardBoxImg.load("HardBox.png");
    gameplayGradient.load("GradientOverlayGameplay.png");
    mainEnemy.setup();
    

    
    isHittingLeft = false;
    isHittingRight = false;
    isLeftInSafe = false;
    isRightInSafe = false;
    
    leftSafeCounter = 0;
    
    shakeAmplitude = 0;
    
    currentMode = 1;
    prevBonusCount =0;
    displayScoreTweenBang = false;

}

void Elements::update(ofPoint finger1, ofPoint finger2, int _fingCount, int _runScore, int _health, bool _leftHit, bool _rightHit, bool _leftSafe, bool _rightSafe, int _curLevel, int _highScore, int _bonusCount, float _currentBonusProgress){
    player.setFingerPos(finger1, finger2);
    player.setFingCount(_fingCount);
    player.setRunScore(_runScore);
    player.setHealth(_health);
    player.setLevel(_curLevel);
    player.setHighScore(_highScore);
    player.setBonusCount(_bonusCount);
    
    isHittingLeft = _leftHit;
    isHittingRight = _rightHit;
    isLeftInSafe = _leftSafe;
    isRightInSafe = _rightSafe;
    
    
    currentBonusProgress = _currentBonusProgress;
    if(_bonusCount>prevBonusCount){
        prevBonusCount = _bonusCount;
        bonusDisplayTweenUp.setParameters( easingQuart, ofxTween::easeIn, 0, 1 ,300, 0);
        bonusDisplayTweenDown.setParameters( easingQuart, ofxTween::easeOut, 0, 1 ,300, 1000);
    }
    updateEnemy();
}

void Elements::updatePlayer(){
    
}

void Elements::updateEnemy(){
    mainEnemy.update();
}

void Elements::draw(){
    drawPlayer();
    //drawEnemy();
    drawGui();
    
}

void Elements::drawPlayer(){

    ofPushMatrix();
    if(isHittingLeft || isHittingRight){
        float shakeAmt = 17;
        shakeAmplitude = shakeAmplitude + 0.5;
        shakeAmplitude = ofClamp(shakeAmplitude, 0, 50);
        
        float xNoise = (shakeAmplitude+shakeAmt)*ofSignedNoise(shakeAmplitude+20*ofGetElapsedTimef());
        float yNoise = (shakeAmplitude+shakeAmt)*ofSignedNoise(shakeAmplitude+10*ofGetElapsedTimef()+ 2000);
        if (isHittingRight) {
            player.setFingerPos(ofPoint(player.getFinger1().x+xNoise,player.getFinger1().y+yNoise ), player.getFinger2());
        }
        if (isHittingLeft) {
            player.setFingerPos(player.getFinger1(), ofPoint(player.getFinger2().x+xNoise,player.getFinger2().y+yNoise) );
        }
        //ofTranslate((shakeAmplitude+shakeAmt)*ofSignedNoise(shakeAmplitude+20*ofGetElapsedTimef()), (shakeAmplitude+shakeAmt)*ofSignedNoise(shakeAmplitude+10*ofGetElapsedTimef()+ 2000));
    }else{
        shakeAmplitude = shakeAmplitude - 0.5;
        shakeAmplitude = ofClamp(shakeAmplitude, 0, 50);
    }
    
    ofPushStyle();
    if(player.getFingCount()>1){

    
        ofSetCircleResolution(3);
        
        //----------Outer Indicator Triangles
        ofNoFill();
        ofSetLineWidth(2);
        //ofSetColor(255, 255, 16);
        ofSetColor(255, 255, 16);
        ofSetCircleResolution(3);
        
        if (isLeftInSafe) {
            leftSafeCounter +=5;
        }else{
            leftSafeCounter -=5;
        }
        leftSafeCounter = ofClamp(leftSafeCounter, 0, player.getRadius()-10);
        
        if (isRightInSafe) {
            rightSafeCounter +=5;
        }else{
            rightSafeCounter -=5;
        }
        rightSafeCounter = ofClamp(rightSafeCounter, 0, player.getRadius()-10);
        
        
        ofPushMatrix();
            ofTranslate(player.getFinger1());
            ofRotateZ(180);
            int colorFadeLeft = ofMap(leftSafeCounter, 0, player.getRadius()-10, 0, 255);
            for (int i=0; i<4; i++) {
                ofSetColor(255, 255, 255, ofMap(i, 4,0, 0, colorFadeLeft));
                //ofSetColor(triangleColor.r, triangleColor.g, triangleColor.b, ofMap(i, 4,0, 0, colorFadeLeft)); //White
                ofDrawCircle(0,0, i*(10*sSF.x) +leftSafeCounter+(5*sSF.x)*sin((float)i/2+8*ofGetElapsedTimef()));
            }
        ofPopMatrix();
        
        int colorFadeRight = ofMap(rightSafeCounter, 0, player.getRadius()-10, 0, 255);
        
        for (int i=0; i<4; i++) {
            ofSetColor(255, 255, 255, ofMap(i, 4,0, 0, colorFadeRight));
            //ofSetColor(triangleColor.r, triangleColor.g, triangleColor.b, ofMap(i, 4,0, 0, colorFadeRight)); //White
            ofDrawCircle(player.getFinger2(), i*(10*sSF.x) + rightSafeCounter + (5*sSF.x)*sin((float)i/2+8*ofGetElapsedTimef()));
        }
        
        
        //Main Player Body
        
        //lines between fingers
        ofFill();
        //ofSetColor(255, 162, 16); //orange
        ofSetColor(255);
        float distBetweenFingers =ofDist(player.getFinger1().x,player.getFinger1().y, player.getFinger2().x, player.getFinger2().y);
        
        //ofEnableSmoothing();
        int numLines = ofMap(player.getHealth(), 0, 100, 1, 5, true);
        
        //int numLines = 6;
        
        //ofColor rotateColor = triangleColor;
        //rotateColor.setHueAngle(triangleColor.getHueAngle()-90);
        ofColor leftColor;
        leftColor.set(ofColor::white);
        leftColor.lerp(triangleColor, ofMap(leftSafeCounter, 0,player.getRadius()-10,0,1));
        ofFloatColor leftFColor =ofFloatColor((float)leftColor.r/255,(float)leftColor.g/255,(float)leftColor.b/255, 1.0);
        ofColor rightColor;
        rightColor.set(ofColor::white);
        rightColor.lerp(triangleColor, ofMap(rightSafeCounter, 0,player.getRadius()-10,0,1));
        ofFloatColor rightFColor =ofFloatColor((float)rightColor.r/255,(float)rightColor.g/255,(float)rightColor.b/255, 1.0);
        
        float lineOffset = ofMap(distBetweenFingers, 0, 850*sSF.x, 16*sSF.y, 3, true);
        int thickness = 4;
        lineOffset = ofClamp(lineOffset,thickness*2, 16);
        for (int i=0; i<numLines; i++) {
            //ofSetLineWidth(1);
           // ofDrawLine(player.getFinger1().x+player.getRadius()/2-3, player.getFinger1().y+i*lineOffset-(numLines/2)*lineOffset,player.getFinger2().x-player.getRadius()/2+3, player.getFinger2().y+i*lineOffset-(numLines/2)*lineOffset);
            //trying a new line drawing method
            ofMesh mesh;
            mesh.setMode(OF_PRIMITIVE_TRIANGLE_FAN);
            //top
            mesh.addVertex(ofVec3f(player.getFinger1().x+player.getRadius()/2-3, player.getFinger1().y+i*lineOffset-(numLines/2)*lineOffset,0));
            mesh.addColor(leftFColor);
            mesh.addVertex(ofVec3f(player.getFinger2().x-player.getRadius()/2+3, player.getFinger2().y+i*lineOffset-(numLines/2)*lineOffset,0));
            mesh.addColor(rightFColor);
            //bottom
            
           
            mesh.addVertex(ofVec3f(player.getFinger2().x-player.getRadius()/2+3, player.getFinger2().y+i*lineOffset-(numLines/2)*lineOffset+thickness,0));
             mesh.addColor(rightFColor);
           
            mesh.addVertex(ofVec3f(player.getFinger1().x+player.getRadius()/2-3, player.getFinger1().y+i*lineOffset-(numLines/2)*lineOffset+thickness,0));
             mesh.addColor(leftFColor);
 
            
            mesh.draw();
        }
        ofSetRectMode(OF_RECTMODE_CENTER);
        //flip one triangle
        ofPushMatrix();
        ofTranslate(player.getFinger1());
        ofRotateZ(180);
        //shadow
        ofSetColor(70, 70, 70,140);
        //ofDrawCircle(0-7+ 2*cos(5*ofGetElapsedTimef()),0-7 + 3*sin(5*ofGetElapsedTimef()), player.getRadius());
        playerShadow.draw(0-7+ 2*cos(5*ofGetElapsedTimef()),0-7 + 3*sin(5*ofGetElapsedTimef()), player.getRadius()*2, player.getRadius()*2);
        ofPopMatrix();
        float modulateColor =20*sin(2*ofGetElapsedTimef());
        ofSetColor(255+ modulateColor,255+modulateColor,255+modulateColor,255);
        //ofDrawCircle(0,0, player.getRadius());
        playerTriangleLeft.draw(player.getFinger1(), player.getRadius()*2, player.getRadius()*2);
 
        
        //DRAW SHADOW
        ofSetColor(70, 70, 70,140);
        //ofDrawCircle(player.getFinger2().x+7+ 2*cos(5*ofGetElapsedTimef()),player.getFinger2().y+7 + 3*sin(5*ofGetElapsedTimef()), player.getRadius());
        playerShadow.draw(player.getFinger2().x+7+ 2*cos(5*ofGetElapsedTimef()),player.getFinger2().y+7 + 3*sin(5*ofGetElapsedTimef()), player.getRadius()*2, player.getRadius()*2);

        
        ofSetColor(255+ modulateColor,255+modulateColor,255+modulateColor,255);
        //ofDrawCircle(player.getFinger2(), player.getRadius());
        playerTriangleRight.draw(player.getFinger2().x, player.getFinger2().y,0, player.getRadius()*2, player.getRadius()*2);
        
        ofSetRectMode(OF_RECTMODE_CORNER);


        
        //debug triangles
        /*
        ofSetColor(255,0,0);
        ofPushMatrix();
        ofTranslate(player.getFinger1().x, player.getFinger1().y-300,40);
        ofRotateZ(180);
        ofDrawCircle(0,0, 40);
        ofPopMatrix();
        
        ofSetColor(0,255,0);
        ofDrawCircle(player.getFinger2().x, player.getFinger2().y-300, 40);
         */
        
      
    }
    ofPopStyle();
    
    ofPopMatrix();

    
    //debug
    /*
    ofSetColor(255);
    ofDrawBitmapString("X: " + ofToString(player.getFinger1().x), player.getFinger1().x, player.getFinger1().y-200);
    ofDrawBitmapString("Y: " + ofToString(player.getFinger1().y), player.getFinger1().x, player.getFinger1().y+20-200);
    
    ofDrawBitmapString("NumTouches: " + ofToString(player.getFingCount()), player.getFinger1().x, player.getFinger1().y+40-200);
    
    ofDrawBitmapString("X: " + ofToString(player.getFinger2().x), player.getFinger2().x, player.getFinger2().y-200);
    ofDrawBitmapString("Y: " + ofToString(player.getFinger2().y), player.getFinger2().x, player.getFinger2().y+20-200);
    */
}

void Elements::drawEnemy(){
    ofPushMatrix();
    ofSetCircleResolution(3);
    ofFill();
    
    ofTranslate(mainEnemy.getLoc());
    ofSetColor(255);
    //scoreFontSmall.drawString("Oh God\nWatch out!", 20*sin(5*ofGetElapsedTimef()), -100);

    for (int i=0; i<20; i++) {
        ofRotateZ((i+1*20)+ 90*ofGetElapsedTimef());
        ofSetColor(ofMap(fmod(i+10*ofGetElapsedTimef(),20), 0, 20, 0, 255),100 ,100);
        ofDrawCircle(0, 0, mainEnemy.getSize()-ofMap(i, 0, 20, 0, mainEnemy.getSize()));
    }
    
    
    ofPopMatrix();
}

void Elements::drawGui(){
    //background box
    if (gameJustStarted) {
        drawStartScreen();
        //if infoboxtapped, draw info screen
    }else if(isCountingDown){
        drawCountdownScreen();
    }else{
        if (player.getHealth()>0) {
            drawGameplayGui();
            displayScoreTweenBang = true;
        }else{
            drawGameOverScreen();
        }
    }
}

void Elements::drawStartScreen(){
    //ofSetColor(140+50*sin(5*ofGetElapsedTimef()));
    //ofFill();
    //ofDrawRectangle(250-10, (ofGetHeight()/2)-50, 300, 200);
    
    ofSetColor(255);
    gameplayGradient.draw(0,0, ofGetWidth(), ofGetHeight());

    //scoreFont.drawString("Tap To Start Game\n\n-Avoid The Sides & Spiky Guys\n-Take Risks\n-2 fingers at all times\n-Play with a friend\n (if you have one)\n-No Cheating <3" ,  250,(ofGetHeight()/2));
    
    startImageBG.draw(0, 0,ofGetWidth(), ofGetHeight());
    string modeString;
    if (currentMode==0) {
        modeString = "Easy";
        easyBoxImg.draw(0,0,ofGetWidth(), ofGetHeight());
    }else if(currentMode==1){
        modeString = "Normal";
        normalBoxImg.draw(0,0,ofGetWidth(), ofGetHeight());
    }else if(currentMode==2){
        modeString = "Hard";
        hardBoxImg.draw(0,0,ofGetWidth(), ofGetHeight());
    }
    startImage.draw(0, 0, ofGetWidth(), ofGetHeight());
    
    scoreFont.drawString(modeString+" High Score: " + addCommasToNumber(player.getHighScore()), ofGetWidth()/2-scoreFont.getStringBoundingBox(modeString+" High Score: " + addCommasToNumber(player.getHighScore()), 0, 0).width/2, ofGetHeight()-20);
    
    //ofDrawLine(ofGetWidth()/2, 0,ofGetWidth()/2, ofGetHeight());
    
}

void Elements::drawCountdownScreen(){
    ofSetColor(255);
    gameplayGradient.draw(0,0, ofGetWidth(), ofGetHeight());
    
    bonusFontBig.drawString("GET READY!", ofGetWidth()/2-bonusFontBig.getStringBoundingBox("GET READY!",0,0).width/2,ofGetHeight()/2-200);
    scoreFont.drawString("Put 2 fingers down" ,  ofGetWidth()/2-scoreFont.getStringBoundingBox("Put 2 fingers down",0,0).width/2,(ofGetHeight()/2)-150);
    
    if(3-(ofGetElapsedTimef()-countDownTimer)>0){ //sometimes it flips past to -1, gross
        bonusFontBig.drawString(ofToString(3-(ofGetElapsedTimef()-countDownTimer),0) ,  ofGetWidth()/2-bonusFontBig.getStringBoundingBox(ofToString(3-(ofGetElapsedTimef()-countDownTimer),0),0,0).width/2,(ofGetHeight()/2)-30);
    }
    
    ofPushStyle();
    ofSetCircleResolution(3);
    ofSetLineWidth(1);
    
    if (player.getFingCount()!=2) {
        for (int i=0; i<5; i++) {
            if(i==0){
                ofFill();
                ofSetColor(255,100);
            }else{
                ofNoFill();
                ofSetColor(255,255);
            }
            ofPushMatrix();
            ofTranslate((300+ 30*sin(6*ofGetElapsedTimef()))*sSF.x, (500+30*cos(5*ofGetElapsedTimef()))*sSF.y);
            ofRotateZ(180);
            ofDrawCircle(0,0, sSF.x*80+30*sin(i*2+ ofGetElapsedTimef()) );
            ofPopMatrix();
            
            ofDrawCircle((800+ 30*sin(-5*ofGetElapsedTimef()))*sSF.x, (500+30*cos(-4*ofGetElapsedTimef()))*sSF.y, sSF.x*80+30*sin(i*2+ ofGetElapsedTimef()));
        }
        
    }
    
    ofPopStyle();
}

void Elements::drawGameplayGui(){
    
        ofPushStyle();
        ofSetLineWidth(1);
        ofPushMatrix();
        //ofSetColor(70,70,70,130);
        //ofFill();
        gameplayGradient.draw(0,0, ofGetWidth(), ofGetHeight());
        //ofDrawRectangle(0, 0, ofGetWidth(), 40);
        //ofDrawRectangle(guiLoc.x-10, guiLoc.y-30, 340, 115);
        
        //score
        ofSetColor(255);

        scoreFont.drawString("Score: " + addCommasToNumber(player.getRunScore()), 50,30);

        //bonus progress display
        scoreFontTiny.drawString("Bonus:" + ofToString(player.getBonusCount()) + "x", 50,47);
        ofFill();
        ofDrawRectangle(127,41, ofMap(currentBonusProgress, 0, 1, 0, 70), 3);
        ofNoFill();
        ofDrawRectangle(127,41, 70, 3);
    
        //Bonus display popup
        ofPushMatrix();
        //ofTranslate(50*ofSignedNoise(3*ofGetElapsedTimef()),5*ofSignedNoise(3*ofGetElapsedTimef()+4385));
        ofTranslate(ofMap(bonusDisplayTweenUp.update()*0.5+bonusDisplayTweenDown.update()*0.5,0,1,-200,200),0);
        ofSetColor(255,255,255,ofMap(bonusDisplayTweenUp.update()-bonusDisplayTweenDown.update(),0,1,0,255));
        //bonusFontBig.drawString("Bonus!", ofGetWidth()/2-bonusFontBig.getStringBoundingBox("Bonus!",0,0).width/2,ofGetHeight()/2-100);
        //bonusFontSmall.drawString("+10000pts", ofGetWidth()/2-bonusFontSmall.getStringBoundingBox("+10000pts",0,0).width/2,ofGetHeight()/2-50);
        bonusFontSmall.drawString("Bonus! +10000pts", 48,83);

        ofPopMatrix();
    
        //Finger lift penalty display popup
        ofPushMatrix();
        //ofTranslate(50*ofSignedNoise(3*ofGetElapsedTimef()),5*ofSignedNoise(3*ofGetElapsedTimef()+4385));
        ofTranslate(0, ofMap(fingerPenaltyTweenUp.update()*0.5+fingerPenaltyTweenDown.update()*0.5,0,1,-70,70));
        ofSetColor(255,50,50,ofMap(fingerPenaltyTweenUp.update()-fingerPenaltyTweenDown.update(),0,1,0,255));
        scoreFontTiny.drawString("Finger Lift Penalty!", ofGetWidth()/2-scoreFontTiny.getStringBoundingBox("Finger Lift Penalty!",0,0).width/2,60);
        ofSetColor(255,255,255,ofMap(fingerPenaltyTweenUp.update()-fingerPenaltyTweenDown.update(),0,1,0,255));
        scoreFontTiny.drawString("Finger Lift Penalty!", ofGetWidth()/2-scoreFontTiny.getStringBoundingBox("Finger Lift Penalty!",0,0).width/2-1,59);

        ofPopMatrix();

        //health
    
        if (isHittingRight || isHittingLeft) {
            //ofSetColor(200+50*sin(12*ofGetElapsedTimef()), ofMap(player.getHealth(), 0, 100, 0, 170,true)+50*sin(12*ofGetElapsedTimef()), 0);
             ofSetColor(150+110*sin(12*ofGetElapsedTimef()), 0,0, 255);
        }else{
            //ofSetColor(255, ofMap(player.getHealth(), 0, 100, 0, 255,true), 0);
            ofSetColor(255);
        }
        ofFill();
        ofDrawRectangle(ofGetWidth()/2-150, 15, ofMap(player.getHealth(), 0, 100, 0, 300,true), 15);
        ofSetColor(255);
        scoreFont.drawString("HP: ",  ofGetWidth()/2-200,30);
        ofNoFill();
        ofDrawRectangle(ofGetWidth()/2-150, 15, 300, 15);
        
        //Level
        scoreFont.drawString("Level: " + ofToString(player.getLevel()),  ofGetWidth()/2+400,30);
        ofPopMatrix();
        ofPopStyle();
        
        /*
         if (isHittingRight) {
         scoreFontSmall.drawString("You're taking damage!\nStay outta here",  50,400);
         }
         
         if (isHittingLeft) {
         scoreFontSmall.drawString("You're taking damage!\nStay outta here!",  1000,400);
         }
         */

}

void Elements::drawGameOverScreen(){
    //GAME OVER!!!
    ofSetColor(255);
    gameplayGradient.draw(0,0, ofGetWidth(), ofGetHeight());

    ofSetColor(50,50,200+50*sin(12*ofGetElapsedTimef()),110);
    ofFill();
    ofDrawRectangle(0, (ofGetHeight()/2)-120*sSF.y, ofGetWidth(),300*sSF.y);
    
    if (displayScoreTweenBang) {
        displayScoreTweenBang = false;
        displayTotalScoreTween.setParameters( easingQuart, ofxTween::easeIn, 0, player.getTotalScore() ,1000, 0);

    }
    
    string modeString;
    if (currentMode==0) {
        modeString = "Easy";
    }else if(currentMode==1){
        modeString = "Normal";
    }else if(currentMode==2){
        modeString = "Hard";
    }
    ofPushMatrix();
    ofSetColor(255);
    ofTranslate(50*ofSignedNoise(3*ofGetElapsedTimef()),5*ofSignedNoise(3*ofGetElapsedTimef()+4385));
    bonusFontBig.drawString("Game Over!", ofGetWidth()/2-bonusFontBig.getStringBoundingBox("Game Over!",0,0).width/2,ofGetHeight()/2-150*sSF.y);
    ofPopMatrix();
    
    ofSetColor(255);
    //Run Score
    //Bonuses
    //Total Score
    //High Score + (New high score signifier)
    //Difficulty
    //Level Reached
    
    int bonusMultiplier = 10000;
    scoreFont.drawString("RUN SCORE: " + addCommasToNumber(player.getRunScore()), ofGetWidth()/2-scoreFont.getStringBoundingBox("RUN SCORE: " + addCommasToNumber(player.getRunScore()),0,0).width/2, 250*sSF.y);
    
    scoreFont.drawString("Bonus Amount: " + addCommasToNumber(player.getBonusCount()*bonusMultiplier), ofGetWidth()/2-scoreFont.getStringBoundingBox("Bonus Amount: " + addCommasToNumber(player.getBonusCount()*bonusMultiplier),0,0).width/2, 280*sSF.y);
    
    scoreFontTotalScore.drawString("Total Score: " + addCommasToNumber(displayTotalScoreTween.update()), ofGetWidth()/2-scoreFontTotalScore.getStringBoundingBox("Total Score: " + addCommasToNumber(displayTotalScoreTween.update()),0,0).width/2, 320*sSF.y);
    
    if(isNewHighScore){
        scoreFont.drawString(" NEW High Score!: " + addCommasToNumber(player.getHighScore()), ofGetWidth()/2-scoreFont.getStringBoundingBox("NEW High Score!: " + addCommasToNumber(player.getHighScore()),0,0).width/2+25*ofSignedNoise(3.5*ofGetElapsedTimef()+4000), 360*sSF.y);
    }else{
        scoreFont.drawString("High Score: " + addCommasToNumber(player.getHighScore()), ofGetWidth()/2-scoreFont.getStringBoundingBox("High Score: " + addCommasToNumber(player.getHighScore()),0,0).width/2, 360*sSF.y);
    }
    
    scoreFont.drawString("Difficulty: " + modeString, ofGetWidth()/2-scoreFont.getStringBoundingBox("Difficulty: " + modeString,0,0).width/2, 390*sSF.y);
    
    scoreFont.drawString("Level Reached: " + ofToString(player.getLevel()), ofGetWidth()/2-scoreFont.getStringBoundingBox("Level Reached: " + ofToString(player.getLevel()),0,0).width/2, 420*sSF.y);
    
    scoreFont.drawString("Double tap for menu", ofGetWidth()/2-scoreFont.getStringBoundingBox("Double tap for menu",0,0).width/2, 470*sSF.y);

}

string Elements::addCommasToNumber(int _val){
    string numWithCommas = ofToString(_val);
    int insertPosition = numWithCommas.length() - 3;
    while (insertPosition > 0) {
        numWithCommas.insert(insertPosition, ",");
        insertPosition-=3;
    }
    
    return numWithCommas;
}

void Elements::setGameStarted(bool didGameStart){
    gameJustStarted = didGameStart;
}
void Elements::setCountdown(bool _isCountingDown, float _countDownTimer){
    isCountingDown = _isCountingDown;
    countDownTimer = _countDownTimer;
}

void Elements::setCurrentMode(int _mode){
    currentMode = _mode;
}

void Elements::setTriangleColor(ofColor _color){
    
   // float hueAngle = _color.getHueAngle();
    
    triangleColor = _color;
    //triangleColor.setHueAngle(hueAngle+90);
}

void Elements::setTotalScore(int _totalScore, bool _isNewHighScore){
    player.setTotalScore(_totalScore);
    isNewHighScore = _isNewHighScore;
}

void Elements::setFingerLiftPenalty(bool _penaltyForFingerLift){
    if (_penaltyForFingerLift) {
        fingerPenaltyTweenUp.setParameters( easingQuart, ofxTween::easeIn, 0, 1 ,300, 0);
        fingerPenaltyTweenDown.setParameters( easingQuart, ofxTween::easeOut, 0, 1 ,300, 1000);
    }
}




