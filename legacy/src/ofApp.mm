#include "ofApp.h"
#import <sys/utsname.h> // import it in your header or implementation file.


NSString* deviceName()
{
    struct utsname systemInfo;
    uname(&systemInfo);
    
    return [NSString stringWithCString:systemInfo.machine
                              encoding:NSUTF8StringEncoding];
}


//--------------------------------------------------------------
void ofApp::setup(){
    
    	//ofSetOrientation(OF_ORIENTATION_90_LEFT);
    
    //Ugh different iPhone Plus resolution is a headache..have to scale things up 150% or x1.5
    sSF = ofVec2f(1.0,1.0);
    getScreenScaleFactor();
    
    
    env.setup(sSF);
    logic.setup(sSF);
    gameElements.setup(sSF);
    
    finger[0] = ofPoint(800,800);
    finger[1] = ofPoint(1000,800);
    
    noiseAmount.set("Noise Amt", 0.005, 0, 0.1);
    noiseStep.set("Noise step", 0.4, 0, 0.6);
    wallSpeed.set("WallSpeed", 5, 1, 20);
    noiseAmplitude.set("Noise Amplitude", 500, 1, 1000);
    toggleFont.load("Lovelo Line Bold.otf", 36);
    
    chordSound.load("Chords.mp3");
    chordSound.play();
    chordSound.setLoop(true);
    melodySound.load("Melody.mp3");
    melodySound.play();
    melodySound.setLoop(true);
    
    bonusSound[0].load("BonusSound1.mp3");
    bonusSound[0].setLoop(false);
    bonusSound[0].setVolume(0.75);
    bonusSound[1].load("BonusSound2.mp3");
    bonusSound[1].setLoop(false);
    bonusSound[1].setVolume(0.75);
    bonusSound[2].load("BonusSound3.mp3");
    bonusSound[2].setLoop(false);
    bonusSound[2].setVolume(0.75);
    errorSound[0].load("ErrorSound1.mp3");
    errorSound[0].setLoop(false);
    errorSound[0].setVolume(0.75);
    errorSound[1].load("ErrorSound2.mp3");
    errorSound[1].setLoop(false);
    errorSound[1].setVolume(0.75);
    
    gui.setup();
    gui.add(noiseAmount);
    gui.add(dummySpacer);
    gui.add(dummySpacer);
    gui.add(dummySpacer);
    gui.add(wallSpeed);
    gui.add(dummySpacer);
    gui.add(dummySpacer);
    gui.add(dummySpacer);
    gui.add(noiseStep);
    gui.add(dummySpacer);
    gui.add(dummySpacer);
    gui.add(dummySpacer);
    gui.add(noiseAmplitude);
    
    ofSetCircleResolution(42);
    
    gameStarted = false;
    
    isPaused = false;
    
    pauseImage.load("PauseMenu.png");
    infoImage.load("InfoScreen.png");
    
    pauseBox.set(ofGetWidth()-75*sSF.x, 0,200*sSF.x,75*sSF.y);
    unPauseBox.set(ofGetWidth()-300*sSF.x, 0, 300*sSF.x, 200*sSF.y);
    gameRestartBox.set(0, 0, 300*sSF.x, 200*sSF.y);
    infoBox.set(900*sSF.x, 500*sSF.y, 250*sSF.x, 200*sSF.y); //inconsistency with how i call this
    musicToggleBox.set(ofGetWidth()/2-150*sSF.x, ofGetHeight()-100*sSF.y, 300*sSF.x,100*sSF.y);
    
    showInfo = false;
    
    isMusicPlaying = true;
    prevBonusCount = 0;
    
    appSettingsXML.loadFile(ofxiOSGetDocumentsDirectory() + "AppSettings.xml"); //lets store whether the music is playing
    isMusicPlaying = (bool)appSettingsXML.getValue("MUSICPLAYING", 1);
    chordSound.setPaused(!isMusicPlaying); //pause or un pause music if the music is playing at start or not
    melodySound.setPaused(!isMusicPlaying);

    
    //ofSetOrientation(OF_ORIENTATION_90_LEFT);
    //ofSetOrientation(OF_ORIENTATION_DEFAULT);
    //ofxiOS
    

}

//--------------------------------------------------------------
void ofApp::update(){
    
    if (!isPaused) {
        
        if(logic.getLeftWallHit()||logic.getRightWallHit()){
            chordSound.setSpeed(ofRandom(-2,2));
            chordSound.setVolume(ofRandom(0.2, 1.0));
            melodySound.setSpeed(ofRandom(-2,2));
            melodySound.setVolume(ofRandom(0.2, 1.0));
        }else{
            chordSound.setSpeed(1.0);
            chordSound.setVolume(1.0);
            melodySound.setSpeed(1.0);
            melodySound.setVolume(1.0);
        }
        
        gameElements.setGameStarted(logic.getGameJustStarted());
        
        gameElements.setCountdown(logic.getIsCountingDown(), logic.getCountdownTimer());
        
        
        //Offset the triggers from being under your fingers:
        int triDisplace = -80*sSF.y; //- above your fingers by 80 pixels
        if (finger[0].x<finger[1].x) {
            leftFinger = finger[0];
            rightFinger = finger[1];
            leftFinger.y = leftFinger.y +triDisplace;
            rightFinger.y = rightFinger.y +triDisplace;
        }else{
            leftFinger = finger[1];
            rightFinger = finger[0];
            leftFinger.y = leftFinger.y + triDisplace;
            rightFinger.y = rightFinger.y + triDisplace;
        }
        
        if (touchNum<2) {
            leftFinger.set(ofGetWidth()/2, -500);
            rightFinger.set(ofGetWidth()/2, -500);
        }
        
        env.update();
        env.setLevel(logic.getLevel());
        gameElements.setTriangleColor(env.getLevelColor());
        
        logic.update(finger[0], rightFinger, touchNum);
        gameElements.setCurrentMode(logic.getGameMode());//ugh c++
        env.setCurrentMode(logic.getGameMode());
        
        gameElements.update(leftFinger, rightFinger, touchNum, logic.getRunScore(), logic.getShipHealth(), logic.getRightWallHit(), logic.getLeftWallHit(), logic.getLeftInSafe(), logic.getRightInSafe(),logic.getLevel(), logic.getHighscore(), logic.getBonusCount(), logic.getCurrentBonusProgress());
        gameElements.setTotalScore(logic.getTotalScore(), logic.getIsNewHighScore());
        gameElements.setFingerLiftPenalty(logic.getFingerLiftPenalty());
        
        if (logic.getBonusCount()>prevBonusCount && isMusicPlaying && logic.getIsPlaying()) {
            prevBonusCount = logic.getBonusCount();
            bonusSound[(int)ofRandom(0,15)%3].play();
        }
        
        if (logic.getFingerLiftPenalty() && isMusicPlaying && logic.getIsPlaying()) {
            errorSound[(int)ofRandom(0,15)%2].play();
        }
        
    }
    
    logic.setShowingInfo(showInfo);


}

//--------------------------------------------------------------
void ofApp::draw(){
    
    ofBackground(0);
    

    env.drawWalls(logic.getLeftInSafe(), logic.getRightInSafe(), logic.getLeftWallHit(), logic.getRightWallHit());
    
    logic.checkWallCollision(ofPoint(leftFinger.x-55, leftFinger.y), env.getLeftSafe(), env.getLeftWall(), true);
    logic.checkWallCollision(ofPoint(rightFinger.x+55, rightFinger.y), env.getRightSafe(), env.getRightWall(), false); //75 is offset for half of player radius, not handled automatically right now...doing 55 to give a bit of a buffer on either side
    
    if(showInfo){
        ofSetColor(255);
        //scoreFont.drawString("Info!!! goes here", 200,200);
        infoImage.draw(0,0,ofGetWidth(), ofGetHeight());
        ofSetColor(0);
        if (isMusicPlaying) {
            toggleFont.drawString("Sound On", ofGetWidth()/2-toggleFont.getStringBoundingBox("Sound On", 0, 0).width/2, ofGetHeight()-40);
        }else{
            toggleFont.drawString("Sound Off", ofGetWidth()/2-toggleFont.getStringBoundingBox("Sound Off", 0, 0).width/2, ofGetHeight()-40);
        }
    }else{
        gameElements.draw();
    }
    
    if (isPaused) {
        ofSetColor(255);
        pauseImage.draw(0,0,ofGetWidth(), ofGetHeight());
    }

    
    
    //for debug only:
    //gui.draw();
    //logic.drawDebugGameLogic();
    //ofDrawBitmapString(ofToString(ofGetFrameRate()), 300, 300);
    
    //ofSetColor(255);
    //ofDrawBitmapString(debugTouchString, 300,300, 0);
    //ofDrawBitmapString(debugTouchString2, 300,330, 0);
    //ofDrawBitmapString(debugTouchString3, 300,360, 0);
    //scoreFont.drawString("TouchNUM: "+ofToString(touchNum), 50,100);
   // Default@2x
   // Default-Portrait-736h@3x
    
    ofSetColor(127,255,127,255);
    /*
    ofDrawBitmapStringHighlight("Is Paused: " + ofToString(isPaused), 300,300, 0);
    ofDrawBitmapStringHighlight("Is Playing: " + ofToString(logic.getIsPlaying()), 300,320, 0);
    ofDrawBitmapStringHighlight("Is CountDown: " + ofToString(logic.getIsCountingDown()), 300,340, 0);
    ofDrawBitmapStringHighlight("ShowInfo: " + ofToString(showInfo), 300,360, 0);
    ofDrawBitmapStringHighlight("Is Gameover: " + ofToString(logic.getGameOver()), 300,380, 0);
     */

    //ofDrawRectangle(musicToggleBox);
    
    
}

//--------------------------------------------------------------
void ofApp::exit(){

}

//--------------------------------------------------------------
void ofApp::touchDown(ofTouchEventArgs & touch){
    
    touchNum = 0;
    //bah...touch ID stops updating sometimes and moves to a new ID...how to track the change...
    
    if ((showInfo==false && isPaused==false) && ( logic.getIsPlaying() || logic.getIsCountingDown()) && logic.getGameOver()==false) { //if we're not showing info, the game isn't playing, and its not paused, don't allow touch input
    
        
        if (touch.id==0) {
            finger[0]=ofVec2f(touch.x, touch.y);
            touch0Down = true;
        }
        
        if (touch.id==1) {
            //swap position
            finger[1]=ofVec2f(touch.x, touch.y);
            touch1Down = true;
        }
        
        if (touch.id==2) {
            touch2Down = true;
        }
        
        touchNum = touch.numTouches; //must always be 2 or more, or it will be a penalty

    }
    
    
}

//--------------------------------------------------------------
void ofApp::touchMoved(ofTouchEventArgs & touch){
    touchNum = 0;

    //Touch control code is is in ofxIOSEagleView.mm
    

    if ((showInfo==false && isPaused==false) && ( logic.getIsPlaying() || logic.getIsCountingDown()) && logic.getGameOver()==false) { //if we're not showing info, the game isn't playing, and its not paused, don't allow touch input
        
        //cout<<showInfo << logic.getIsPlaying() << logic.getIsCountingDown() << isPaused << logic.getGameOver()<<endl;

        if ((touch.id==0) && !pauseBox.inside(touch.x, touch.y) ) {

            finger[0]=ofVec2f(touch.x, touch.y);
            //debugTouchString = debugTouchString2 = debugTouchString = "";
        }
        
        if ((touch.id==1)  && !pauseBox.inside(touch.x, touch.y) ) { //dont let it snap to the pausebox area
            //swap position

            finger[1]=ofVec2f(touch.x, touch.y);
        }
        //New fix for jumbled touches...lets see if this works
        if (touch2Down && !touch0Down && touch.id==2) {
            if(!pauseBox.inside(touch.x, touch.y)){
                finger[0]=ofVec2f(touch.x, touch.y);
            }
        }
        
        if (touch2Down && !touch1Down && touch.id==2) {
            if(!pauseBox.inside(touch.x, touch.y)){
                finger[1]=ofVec2f(touch.x, touch.y);
            }
        }
        
        touchNum = touch.numTouches; //must always be 2 or more, or it will be a penalty

    }
    
}

//--------------------------------------------------------------
void ofApp::touchUp(ofTouchEventArgs & touch){
    touchNum = 0;
    
    if ((showInfo==false && isPaused==false) && ( logic.getIsPlaying() || logic.getIsCountingDown()) && logic.getGameOver()==false) { //if we're not showing info, the game isn't playing, and its not paused, don't allow touch input

        if (touch.id==0) {
            finger[0]=ofVec2f(touch.x, touch.y);
            touch0Down = false;
        }
        
        if (touch.id==1) {
            //swap position
            finger[1]=ofVec2f(touch.x, touch.y);
            touch1Down = false;
        }
        
        if (touch.id==2) {
            touch2Down = false;
        }
        
        touchNum = touch.numTouches; //must always be 2 or more, or it will be a penalty
    }
    
    
    
    if(isPaused && unPauseBox.inside(touch.x, touch.y)){
        isPaused = false;
        //cout<<"UnPaused"<<endl;
    }
    
    if (pauseBox.inside(touch.x, touch.y) && logic.getIsPlaying()) {
        isPaused = true;
    }
    

    
    if (isPaused && gameRestartBox.inside(touch.x, touch.y)) {
        //restart game
        isPaused = false;
        logic.externalRestartGame();
    }
    
    if (!logic.getIsPlaying() && !logic.getGameOver() && !isPaused && infoBox.inside(touch.x, touch.y)) {
        showInfo = !showInfo;
        //cout<<"Showing info: " << showInfo <<endl;
    }
    
    if(showInfo && musicToggleBox.inside(touch.x, touch.y)){
        isMusicPlaying = !isMusicPlaying;
        chordSound.setPaused(!isMusicPlaying);
        melodySound.setPaused(!isMusicPlaying);
        appSettingsXML.setValue("MUSICPLAYING", isMusicPlaying);
        appSettingsXML.saveFile( ofxiOSGetDocumentsDirectory() + "AppSettings.xml" );
    }
    
}

void ofApp::getScreenScaleFactor(){
    
    //iPhone 6 - 1136 x640
    //iPhone 6 Plus - 1704 x 960
    
    //When this was originally programmed, it was all made for iPhone6 resolution - which means it wont scale properly on an iphone 6+ or 6S+ - so we have to check here to calculate the screen size and scale everything appropriately in the other areas of the code - awful, but a side effect of having layout here instead
    ofVec2f screenScaleFactor = ofVec2f(1.0,1.0);
    int originalWidth = 1136; //I originally coded it for this
    int originalHeight = 640;
    
    int newWidth = ofGetWidth();
    int newHeight = ofGetHeight();
    
    screenScaleFactor.x = (float)newWidth/originalWidth;
    screenScaleFactor.y = (float)newHeight/originalHeight;
    
    
    cout<<ofxiOSNSStringToString(deviceName())<<endl;
    
    cout<<"Width:"+ ofToString(ofGetWidth())<<endl;
    cout<<"Height:"+ ofToString(ofGetHeight())<<endl;
    
    cout<<"W Scale Factor:"+ ofToString(screenScaleFactor.x)<<endl;
    cout<<"H Scale Factor:"+ ofToString(screenScaleFactor.y)<<endl;
    
    sSF = screenScaleFactor;

}

//--------------------------------------------------------------
void ofApp::touchDoubleTap(ofTouchEventArgs & touch){

}

//--------------------------------------------------------------
void ofApp::touchCancelled(ofTouchEventArgs & touch){
    
}

//--------------------------------------------------------------
void ofApp::lostFocus(){

}

//--------------------------------------------------------------
void ofApp::gotFocus(){

}

//--------------------------------------------------------------
void ofApp::gotMemoryWarning(){

}

//--------------------------------------------------------------
void ofApp::deviceOrientationChanged(int newOrientation){

}
