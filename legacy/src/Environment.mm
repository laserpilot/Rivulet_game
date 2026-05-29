#include "Environment.h"

//--------------------------------------------------------------
void Environment::setup(ofVec2f _screenScaleFactor){
    
    sSF = _screenScaleFactor;
    
    setupWalls();
    
    trackCount = 0;
    trackInc = 0;
    safeWidth = 100;
    currentLevel = 0;
    
    speedAdvance = 5;
    noiseStep = 0.4;
    noiseAmt = 0.005;
    noiseAmplitude=500;
    
    numWalls = 9;
    wallNum =0;
    leftOffsetX = 400;
    rightOffsetX = 1100;
    rightHitCounter=leftHitCounter =0;
    rightSafeCounter=leftSafeCounter =0;
    prevLevel =0;
    
    int numMeshes = 7;
    for (int i=0; i<numMeshes; i++) {
        ofMesh tempMesh;
        rightSafeMesh.push_back(tempMesh);
        rightSafeMesh[i].setMode(OF_PRIMITIVE_TRIANGLE_STRIP);
        leftSafeMesh.push_back(tempMesh);
        leftSafeMesh[i].setMode(OF_PRIMITIVE_TRIANGLE_STRIP);
    }
    
    leftSafeBorderMesh.setMode(OF_PRIMITIVE_TRIANGLE_STRIP);
    rightSafeBorderMesh.setMode(OF_PRIMITIVE_TRIANGLE_STRIP);
    
    shakeAmplitude = 0.0;
    
    noiseBumpSmooth = 0;
    
    currentGameMode = 1;
    
    currentLeftSideNoiseVal = 0;
    chunkTimer = 0;
    chunkSample = false;
    chunkCounter = 0;
    
    normalDirection = true;
    
}

void Environment::setupWalls(){
    // Setup and allocate resources used in the signed noise demo.
    
    nLeftNoise = 500;
    leftNoise = new float[nLeftNoise];
    for (int i=0; i<nLeftNoise; i++){
        leftNoise[i] = 0;
    }
    
    leftNoiseCursor = 10.0;
    
    nRightNoise = 500;
    rightNoise = new float[nRightNoise];
    for (int i=0; i<nRightNoise; i++){
        rightNoise[i] = 0;
    }

    rightNoiseCursor = 50.0;
}

//--------------------------------------------------------------
void Environment::update(){
    // Shift all of the old data forward through the array
    //LEFT
    

    
    //lets get rid of the speed advance array characteristics and instead, scale Y appropriately and just draw everything further off screen than it needs to be...
    
    if (normalDirection) {
        for (int i=(nLeftNoise-1); i>0; i-- ){
            leftNoise[i] = leftNoise[i-1];
        }
    }else{
        for (int i=0; i<nLeftNoise-1; i++ ){
            leftNoise[i] = leftNoise[i+1];
        }
    }

    
    // Compute the latest data, and insert it at the head of the array.
    // Here is where ofSignedNoise is requested.
    float leftNoiseStep    = noiseAmt;
    float leftNoiseAmount  = noiseStep;
    
    if (chunkSample) {
        if (chunkTimer+(ofRandom(0.01,2))<ofGetElapsedTimef()) {
            chunkTimer = ofGetElapsedTimef();
            currentLeftSideNoiseVal = leftNoiseAmount * ofSignedNoise( leftNoiseCursor ); //sample the noise every 3 seconds, but keep pushing it back
        }
        
    }else{
        currentLeftSideNoiseVal = leftNoiseAmount * ofSignedNoise( leftNoiseCursor );
    }
    
    if (normalDirection) {
        leftNoise[0] = currentLeftSideNoiseVal;
    }else{
        leftNoise[nLeftNoise-1] = currentLeftSideNoiseVal;
    }
    
    
    //Reverse Direction
    //leftNoise[nLeftNoise-1] = currentLeftSideNoiseVal;
    leftNoiseCursor += leftNoiseStep;
    
    //RIGHT
    if(normalDirection){
        for (int i=(nRightNoise-1); i>0; i--){
            rightNoise[i] = rightNoise[i-1];
        }
    }else{
        for (int i=0; i<nRightNoise-1; i++ ){
            rightNoise[i] = rightNoise[i+1];
        }
    }
    
    // Compute the latest data, and insert it at the head of the array.
    // Here is where ofSignedNoise is requested.
    float rightNoiseStep    = noiseAmt;
    float rightNoiseAmount  = noiseStep;
    
    if (chunkSample) {
        if (chunkTimer+(ofRandom(0.01,2))<ofGetElapsedTimef()) {
            chunkTimer = ofGetElapsedTimef();
            currentRightSideNoiseVal = rightNoiseAmount * ofSignedNoise( rightNoiseCursor ); //sample the noise every 3 seconds, but keep pushing it back
        }
        
    }else{
        currentRightSideNoiseVal = rightNoiseAmount * ofSignedNoise( rightNoiseCursor );
    }
    
    if (normalDirection) {
        rightNoise[0] = currentRightSideNoiseVal;
    }else{
        rightNoise[nLeftNoise-1] = currentRightSideNoiseVal;
    }
    rightNoiseCursor += rightNoiseStep;
    

    setLevelConditions();

}

//--------------------------------------------------------------
void Environment::drawWalls(bool leftSafe, bool rightSafe, bool leftHit, bool rightHit){
    
    
    ofPushMatrix();
   
//    if(leftHit || rightHit){ //moved this to shake the player instead
//        float shakeAmt = 17;
//        shakeAmplitude = shakeAmplitude + 0.5;
//        shakeAmplitude = ofClamp(shakeAmplitude, 0, 50);
//        ofTranslate((shakeAmplitude+shakeAmt)*ofSignedNoise(shakeAmplitude+20*ofGetElapsedTimef()), (shakeAmplitude+shakeAmt)*ofSignedNoise(shakeAmplitude+20*ofGetElapsedTimef()));
//    }else{
//        shakeAmplitude = shakeAmplitude - 0.5;
//        shakeAmplitude = ofClamp(shakeAmplitude, 0, 50);
//    }
    
    drawLeftWall(leftSafe, leftHit);
    
    drawRightWall(rightSafe, rightHit);
    
    ofPushStyle();
    //This is to cover up some drawing artifacts on the top and bottom
    ofSetColor(0);
    ofFill();
    ofDrawRectangle(-5, -5, ofGetWidth()+20, 7);
    ofDrawRectangle(-20, ofGetHeight()-3, ofGetWidth()+40, 30);
    ofPopStyle();
    
    ofPopMatrix();
}

void Environment::drawLeftWall(bool leftSafe, bool leftHit){
    //LEFT
    
    
    ofPushMatrix();
    
    ofEnableSmoothing();
    
    //ofTranslate (leftOffsetX, 0,0);
    //ofEnableAlphaBlending();
    //ofEnableSmoothing();
    ofNoFill();
    
    ofSetLineWidth(1);
    
    wallLineR.clear();
    wallLineL.clear();
    safeLineL.clear();
    safeLineR.clear();
    
    for (int i=0; i<leftSafeMesh.size(); i++) {
        leftSafeMesh[i].clear();
    }
    
    leftSafeBorderMesh.clear();
    
    ofMesh leftHitMesh;
    leftHitMesh.setMode(OF_PRIMITIVE_TRIANGLE_STRIP);
    wallLineL.addVertex(ofVec2f(0,0));
    safeLineL.addVertex(ofVec2f(0,0));
    leftHitMesh.addVertex(ofVec2f(0,0));
    
    //color fading
    if (leftSafe){
       leftSafeCounter = leftSafeCounter+0.3;
    }else{
        leftSafeCounter = leftSafeCounter-0.1;
    }
    leftSafeCounter = ofClamp(leftSafeCounter, 0, 1);
    
    

    for (int i=0; i<nLeftNoise-1; i++){
        
        float py = abs(ofMap(i, 0,nLeftNoise,0, ofGetHeight()+20)*speedAdvance);
        float px = leftOffsetX - noiseAmplitude * leftNoise[i]; //original
        
        //px = pow(px, ofMap(px, 0, 100, 0.1, 1, true));
        //cout<<px<<endl;
        //float px = ofMap(noiseAmplitude*leftNoise[i], -noiseAmplitude, noiseAmplitude, 0, ofGetWidth()/2-safeWidth/2)+leftOffsetX-200; //haven't checked the math to understand why 200 works here
        
        if (py>ofGetHeight()+10) { //exit early so you dont draw all the extra crap when this gets longer
            break;
        }
        
        //px = ofClamp(px, 0, 170+ofGetWidth()/2); //dont let the streams cross too far!
        
        //INNER LINES-----------------
        if ((i%3)==0) {
            ofSetLineWidth(1);
            ofSetColor(100);
            float rightPX = rightOffsetX - noiseAmplitude * rightNoise[i];

            ofDrawLine(px+safeWidth, py, rightPX-safeWidth, py); //draw stippled lines between the two waves
        }
        
        wallLineL.addVertex(ofVec2f(px,py));
        safeLineL.addVertex(ofVec2f(px+safeWidth, py));
        for (int j=0; j<leftSafeMesh.size(); j++) {
            

            float stripeSpeed = 3.5;
            
            float colorModulate = 0.55+0.45*sin(0.4*j+i*0.01+stripeSpeed*ofGetElapsedTimef());
            
            //ofColor levelColor = ofColor(150,150,255);
            ofColor staticColor = ofColor(255);
            ofColor rivuletColor = ofColor(ofMap(rightSafeCounter, 0, 1, 127, 0));
            
            rivuletColor = rivuletColor.lerp(staticColor, colorModulate);
            rivuletColor = rivuletColor.lerp(levelColor, leftSafeCounter*0.5);
            
            ofFloatColor meshColor1 = ofFloatColor((float)rivuletColor.r/255, (float)rivuletColor.g/255, (float)rivuletColor.b/255,1);

            
            float stripWidth=((float)safeWidth/leftSafeMesh.size());
            
            meshColor1.a = 0.7;
            
            leftSafeMesh[j].addVertex(ofVec2f(px+j*stripWidth+stripWidth,py));
            leftSafeMesh[j].addColor(meshColor1);
            
            leftSafeMesh[j].addVertex(ofVec2f(px+j*stripWidth,py));
            meshColor1.a = 1.0;
            leftSafeMesh[j].addColor(meshColor1);
        }
        
        leftSafeBorderMesh.addVertex(ofVec2f(px+safeWidth-7,py));
        leftSafeBorderMesh.addColor(ofColor::white);
        leftSafeBorderMesh.addVertex(ofVec2f(px+safeWidth+3,py));
        leftSafeBorderMesh.addColor(ofColor::white);
        
        leftHitMesh.addVertex(ofVec2f(px,py));
        leftHitMesh.addVertex(ofVec2f(0,py));
        
        //drawLeftParallaxLines(i);
        
    }
    
    leftHitMesh.addVertex(ofVec2f(0, abs(speedAdvance*ofGetHeight()+20)));
    wallLineL.addVertex(ofVec2f(0,abs(speedAdvance*ofGetHeight()+20)));
    safeLineL.addVertex(ofVec2f(0,abs(speedAdvance*ofGetHeight()+20)));
    
    ofSetLineWidth(3);
    
    if (leftHit){ //for animation fade
        leftHitCounter = leftHitCounter+0.3;
    }else{
        leftHitCounter = leftHitCounter-0.03;
    }
    leftHitCounter = ofClamp(leftHitCounter, 0, 1);
    
        //DRAW HIT MESH
        for (int i=0; i<numWalls; i++) {
            
            int redBump = ofMap(leftHitCounter, 0, 1, 0,255);
            ofSetColor(redBump-ofMap(i, 0, numWalls, 255, 0), 0,0, redBump);
            ofPushMatrix();
                ofTranslate(-(i*ofMap(i, 0, numWalls, 0, 50)+i*10), 0);
                leftHitMesh.draw();
            ofPopMatrix();
        }
    
        //draw wall lines
        for (int i=0; i<numWalls; i++) {
            ofPushMatrix();
            ofTranslate(-(i*ofMap(i, 0, numWalls, 0, 50)+i*10), 0);
            if(leftHit){
                //red danger
                ofSetColor(127-ofMap(fmod(i+10*ofGetElapsedTimef(), numWalls), 0, numWalls, 0, 255)+127*sin(50*ofGetElapsedTimef()), 0,0, 255);
            }else{
                //white walls
                ofSetColor(255-ofMap(i, 0, numWalls, 0, 255), 255);
            }
            wallLineL.draw();
            ofPopMatrix();
        }
    
        //draw outer safe line
        ofPushMatrix();
            ofSetColor(255);
            for (int j=0; j<leftSafeMesh.size(); j++) {
                leftSafeMesh[j].draw();
            }
    
            if (leftSafe) {
                ofSetLineWidth(6);
                ofSetColor(255, 255, 255);
            }else{
                ofSetLineWidth(6);
                ofSetColor(150);
            }
            //ofTranslate(-5, 0);
            //safeLineL.draw();
            leftSafeBorderMesh.draw();
            ofTranslate(-safeWidth+3, 0);
            leftSafeBorderMesh.draw();
        ofPopMatrix();
    
    ofPopMatrix();
    
    //ofDrawLine(leftOffsetX, 0, leftOffsetX, ofGetHeight());
    //ofDrawBitmapString(ofToString(leftOffsetX), leftOffsetX, 100);
}

void Environment::drawRightWall(bool rightSafe, bool rightHit){
    //========================================================
    //==============================
    //RIGHT-------------------------
    
    
    ofPushMatrix();

    ofNoFill();
    
    ofSetLineWidth(1);
    ofSetColor(200);
    
    for (int i=0; i<rightSafeMesh.size(); i++) {
        rightSafeMesh[i].clear();
    }
    
    rightSafeBorderMesh.clear();
    
    ofMesh rightHitMesh;
    rightHitMesh.setMode(OF_PRIMITIVE_TRIANGLE_STRIP);
    
    wallLineR.addVertex(ofVec2f(ofGetWidth(),0));
    safeLineR.addVertex(ofVec2f(ofGetWidth(),0));
    rightHitMesh.addVertex(ofVec2f(ofGetWidth(),0));
    
    if (rightSafe){
        rightSafeCounter = rightSafeCounter+0.3;
    }else{
        rightSafeCounter = rightSafeCounter-0.1;
    }
    rightSafeCounter = ofClamp(rightSafeCounter, 0, 1);
    
    
    for (int i=0; i<nRightNoise-1; i++){
        
        float py = abs(ofMap(i, 0,nRightNoise,0, ofGetHeight()+20)*speedAdvance);
        float px = rightOffsetX - noiseAmplitude * rightNoise[i]; //original
        
        
        
        //float px = (rightOffsetX-800)+ofMap(noiseAmplitude*rightNoise[i], -noiseAmplitude, noiseAmplitude, ofGetWidth()/2-safeWidth/2, ofGetWidth());
        
        if (py>ofGetHeight()+10) { //exit so you dont draw all the extra crap
            break;
        }
        
        //px = ofClamp(px, 150+ofGetWidth()/2, ofGetWidth()); //dont let the streams cross too far!
        //px = smoothStepScale(px, 150+ofGetWidth()/2, ofGetWidth());
        
        wallLineR.addVertex(ofVec2f(px,py));
        safeLineR.addVertex(ofVec2f(px-safeWidth, py));
        
        for (int j=0; j<rightSafeMesh.size(); j++) {
            float stripWidth=((float)safeWidth/rightSafeMesh.size());
            rightSafeMesh[j].addVertex(ofVec2f(px-j*stripWidth-stripWidth,py));
            
            float stripeSpeed = 4;
            
            float colorModulate = 0.5+0.5*sin(0.4*j+i*0.01+stripeSpeed*ofGetElapsedTimef());
            
            //ofColor levelColor = ofColor(150,150,255);
            ofColor staticColor = ofColor(255);
            ofColor rivuletColor = ofColor(ofMap(rightSafeCounter, 0, 1, 127, 0));
            
            rivuletColor = rivuletColor.lerp(staticColor, colorModulate);
            rivuletColor = rivuletColor.lerp(levelColor, rightSafeCounter*0.5);
            
            ofFloatColor meshColor1 = ofFloatColor((float)rivuletColor.r/255, (float)rivuletColor.g/255, (float)rivuletColor.b/255,1);
            
            //rightSafeMesh[j].addColor(ofFloatColor(colorModulate-rightSafeCounter*0.1, colorModulate-rightSafeCounter*0.1, colorModulate, 1.0));
            meshColor1.a = 0.7;
            rightSafeMesh[j].addColor(meshColor1);
            
            rightSafeMesh[j].addVertex(ofVec2f(px-j*stripWidth,py));
            //rightSafeMesh[j].addColor(ofFloatColor(colorModulate-rightSafeCounter*0.1, colorModulate-rightSafeCounter*0.1, colorModulate, 1.0));
            meshColor1.a = 1.0;
            rightSafeMesh[j].addColor(meshColor1);
        }
        
        rightSafeBorderMesh.addVertex(ofVec2f(px-safeWidth+7,py));
        rightSafeBorderMesh.addColor(ofColor::white);
        rightSafeBorderMesh.addVertex(ofVec2f(px-safeWidth-3,py));
        rightSafeBorderMesh.addColor(ofColor::white);
        
        rightHitMesh.addVertex(ofVec2f(px,py));
        rightHitMesh.addVertex(ofVec2f(ofGetWidth(),py));
        
        //DRAW THOSE DRIFTING HORIZONTAL LINES DOWN THE SIDE OF OUTER WALLS
        //drawRightParallaxLines(i);
    }
    
    //end Point;
    rightHitMesh.addVertex(ofVec2f(ofGetWidth(), speedAdvance*ofGetHeight()+20));
    
    wallLineR.addVertex(ofVec2f(ofGetWidth(),speedAdvance*ofGetHeight()+20));
    safeLineR.addVertex(ofVec2f(ofGetWidth(),speedAdvance*ofGetHeight()+20));
    
    trackInc = trackInc + 0.01;
    //    if(rightHit){
    //        ofSetColor(230-ofMap(i, 0, numWalls, 255, 0)+25*sin(30*ofGetElapsedTimef()), 0,0, 255);
    //    }else{
    //        ofSetColor(10, 10,10, 100);
    //
    //    }
    
    //draw all hit meshes in their gradient
    if (rightHit){
        rightHitCounter = rightHitCounter+0.3;
    }else{
        rightHitCounter = rightHitCounter-0.03;
    }
    rightHitCounter = ofClamp(rightHitCounter, 0, 1);
    
    for (int i=0; i<numWalls; i++) {

        int redBump = ofMap(rightHitCounter, 0, 1, 0,255);
        //ofSetColor(redBump-ofMap(i, 0, numWalls, 255, 0)+25*sin(30*ofGetElapsedTimef()), 0,0, 255);
        ofSetColor(redBump-ofMap(i, 0, numWalls, 255, 0), 0,0, redBump);
        
        ofPushMatrix();
        ofTranslate(i*ofMap(i, 0, numWalls, 0, 50)+i*10, 0);
        
        rightHitMesh.draw();
        
        ofPopMatrix();
        
    }
    
    //draw all lines in opposite gradient
    ofSetLineWidth(3);
    for (int i=0; i<numWalls; i++) {
        ofPushMatrix();
        ofTranslate(i*ofMap(i, 0, numWalls, 0, 50)+i*10, 0);
        if(rightHit){
            //red danger
            ofSetColor(127-ofMap(fmod(i+10*ofGetElapsedTimef(), numWalls), 0, numWalls, 0, 255)+127*sin(50*ofGetElapsedTimef()), 0,0, 255);
        }else{
            //white walls
            ofSetColor(255-ofMap(i, 0, numWalls, 0, 255), 255);
        }
        wallLineR.draw();
        
        ofPopMatrix();
        
    }
    
        ofPushMatrix();
        
            ofSetColor(200,255,200);
            
            if (rightSafe) {
                ofSetLineWidth(3);
                ofSetColor(60, 220+25*sin(8*ofGetElapsedTimef()), 60);
            }else{
                ofSetColor(40, 40, 40);
            }
            
            for (int j=0; j<rightSafeMesh.size(); j++) {
                rightSafeMesh[j].draw();
            }
            
            if (rightSafe) {
                ofSetLineWidth(3);
                ofSetColor(255, 255, 255);
            }else{
                ofSetLineWidth(1);
                ofSetColor(150);
            }
            //safeLineR.draw();
        rightSafeBorderMesh.draw();
        ofTranslate(safeWidth+3, 0);
        rightSafeBorderMesh.draw();
    
        ofPopMatrix();
        
    
    
    ofPopMatrix();
    
    //ofDrawLine(rightOffsetX, 0, rightOffsetX, ofGetHeight());
    //ofDrawBitmapString(ofToString(rightOffsetX), rightOffsetX, 100);
}

//--------------------------------------------------------------

void Environment::setLevelConditions(){
    
    //value = set target function that handles tweening and ramps for values - then the tween would handle the advancing and clamping - then we can make the transitions between levels a little more interesting
    //tweenMe( float _start, float _end) - need to handle stuff like start and stop timing in a smart way - should trigger new advancements only when levels change
    //will still need oscillators and random noise for other things

    if (currentLevel==0) {      // 0 0 0 0 0 0 0 0 0 0 0
        if (isNewLevel) {
            isNewLevel = false;
        }
        noiseAmt = 0.005;
        noiseAmplitude = 300*sSF.x;
        speedAdvance = 2;
        safeWidth = 300*sSF.x;
        leftOffsetX = 100*sSF.x;
        rightOffsetX = 1000*sSF.x;
        levelColor =ofColor(150,150,255);
        newLevelColor = ofColor(150,150,255);
        hueCounter = ofRandom(0,360);
        chunkSample = false;
        normalDirection = true;
    }else if(currentLevel==1){  // 1 1 1 1 1 1 1 1 1 1
        
        //newLevelColor = ofColor(150,150,255); //set this first, or pass it in below...
        //Noise Amt, Noise Ampl, SpeedAdv, SafeWidth, Right offset, Left offset
        setLevelValues(0.01, 500, 4, 275, 900, 200);
 
        
    }else if(currentLevel==2){  //2 2 2 2 2 2 2 2 2 2 2
        
        //newLevelColor = ofColor::orange;

        setLevelValues(0.014, 900, 5, 250, 850, 50);

        if (fmod(ofGetElapsedTimef(), 5)<1) {
            noiseBumpSmooth +=0.001;
            noiseAmt = noiseAmtTween.update() + ofClamp(noiseBumpSmooth, 0, 0.01);
        }else{
            noiseBumpSmooth -=0.001;
            noiseAmt = noiseAmtTween.update()+ofClamp(noiseBumpSmooth, 0, 0.01);
        }

        
        
    }else if(currentLevel==3){ //3 3 3 3 3 3 3 3 3 3 3 3
        
        setLevelValues(0.014, 900, 6.5, 250, 1000, 300);
        
        if (fmod(ofGetElapsedTimef(), 3)<1) {
            noiseBumpSmooth +=0.002;
            noiseAmt = noiseAmtTween.update() + ofClamp(noiseBumpSmooth, 0, 0.02);
        }else{
            noiseBumpSmooth -=0.002;
            noiseAmt = noiseAmtTween.update() + ofClamp(noiseBumpSmooth, 0, 0.02);
        }
    
        
    }else if(currentLevel==4){
        
        setLevelValues(0.04, 500, 7.5, 225, 800, 100);
        
        
    }else if(currentLevel==5){
        

        setLevelValues(0.03, 1200, 9, 200, 1100, 400);
        
    }else if(currentLevel==6){
        
       
        setLevelValues(0.03, 1000, 10, 175, 1000, 300);
        
    }else if(currentLevel==7){
        
       
        setLevelValues(0.02, 1150, 11, 150, 800, 100);
        
        if (fmod(ofGetElapsedTimef(), 2)<0.5) {
            noiseBumpSmooth +=0.002;
            noiseAmt = noiseAmtTween.update() + ofClamp(noiseBumpSmooth, 0, 0.03);
        }else{
            noiseBumpSmooth -=0.002;
            noiseAmt = noiseAmtTween.update() + ofClamp(noiseBumpSmooth, 0, 0.03);
        }
        

    }else if(currentLevel==8){
        
        setLevelValues(0.01, 1000, 12, 150, 1000, 200);
        
        if (fmod(ofGetElapsedTimef(), 2)<0.5) {
            noiseBumpSmooth +=0.001;
            noiseAmt = noiseAmtTween.update() + ofClamp(noiseBumpSmooth, 0, 0.02);
        }else{
            noiseBumpSmooth -=0.002;
            noiseAmt = noiseAmtTween.update() + ofClamp(noiseBumpSmooth, 0, 0.02);
        }
        
        chunkSample = true;
        
        
    }else if(currentLevel==9){
        
        setLevelValues(0.01, 1100, 12, 150, 700, 50);
        chunkSample = false;
    }else if(currentLevel==10){
        
        setLevelValues(0.01, 1050, 13, 150, 1000, 50);
    }else if(currentLevel==11){
        
        setLevelValues(0.03, 600, 14, 150, 1100, 400);
    }else if(currentLevel==12){
        //Really thin lines
        setLevelValues(0.017, 500, 12, 75, 900, 100);
    }else if(currentLevel==13){
        
        setLevelValues(0.03, 700, 11, 150, 1100, 400);
        //suddenly reverse direction and slow down
        normalDirection = false;
    }else if(currentLevel==14){
        
        setLevelValues(0.03, 600, 12, 160, 1000, 300);
        //Return to normal direction
        normalDirection = true;
    }else if(currentLevel>=15){ //weeeeird shit after this
        
        float randomTime = 1;
        if(isNewLevel){
            randomTime = ofRandom(0.1, 3);
        }
        
        //funky stuff for levels 15-18...logic sucks, deal with it
        chunkSample = false; //just in case something gets flipped the other way and stuck there in the middle of a level transition
        if(currentLevel==16){
            chunkSample = true;
            setLevelValues(0.015, 450, 14, 90, 1100, 400);
        }else if(currentLevel==17){
            chunkSample = false;
            setLevelValues(0.025, 800, 15, 150, 900, 100);

        }else if(currentLevel==32){
            chunkSample = true;
        }else if(currentLevel==33){
            chunkSample = false;
        }
        
        if(currentLevel==15 || currentLevel==17 || currentLevel==19){
            //return to normal direction
            if (fmod(ofGetElapsedTimef()+2, 2)<randomTime) {
                chunkSample = true;
            }else{
                chunkSample = false;
            }
            if(currentLevel==15){ //hey i know it's ugly, but whatever
                setLevelValues(0.03, 800, 15, 150, 1100, 300);
            }
        }
        
        if (fmod(ofGetElapsedTimef(), 2)<randomTime+0.5 && currentLevel>15) {
            noiseAmt = noiseAmtTween.update()+ 0.03 + 0.05*sin(3*ofGetElapsedTimef());
        }else{
            noiseAmt = noiseAmtTween.update();
        }

  
        if (currentLevel>17) { //just go on forever
            speedAdvance=speedAdvance+0.001;
            speedAdvance = ofClamp(speedAdvance, 0, 15+ (currentLevel-12)); //speed just continues increasing after level 9
            if (isNewLevel) {
                
                isNewLevel = false;
                int tTime = ofRandom(2000,5000);
                
                noiseAmtTween.setParameters( easingQuart, ofxTween::easeInOut, noiseAmt, ofRandom(0.015,0.075), tTime, 0);
                noiseAmplTween.setParameters( easingQuart, ofxTween::easeInOut, noiseAmplitude, ofRandom(550,950)*sSF.x,tTime, 0);
                safeWidthTween.setParameters( easingQuart, ofxTween::easeInOut, safeWidth, ofRandom(90,170)*sSF.x,tTime, 0);
    
                //logic to move stuff off center
                int centerPt = ofRandom(ofGetWidth()/2-400,ofGetWidth()/2+400);
                
                int distFromCenter = abs(centerPt-ofGetWidth()/2);
                
                int riverWidth = ofRandom(200,400)+ ofMap(distFromCenter,400,0,200,500)*sSF.x;
                riverWidth=ofClamp(riverWidth, 400*sSF.x, 900*sSF.x);
                
                
                int newRightOffset = centerPt+riverWidth/2;
                int newLeftOffset = centerPt-riverWidth/2;
                //cout<< "Right: " << newRightOffset << " Left: " << newLeftOffset <<endl;
                
                newLeftOffset = ofClamp(newLeftOffset, 50, 500);
                newRightOffset = ofClamp(newRightOffset, 700, ofGetWidth());
                rightOffsetTween.setParameters( easingQuart, ofxTween::easeInOut, rightOffsetX, newRightOffset*sSF.x ,tTime, 0);
                leftOffsetTween.setParameters( easingQuart, ofxTween::easeInOut, leftOffsetX, newLeftOffset*sSF.x,tTime, 0);
                
            }
            
            noiseAmt = noiseAmtTween.update();
            noiseAmplitude = noiseAmplTween.update();
            safeWidth = safeWidthTween.update();
            rightOffsetX = rightOffsetTween.update();
            leftOffsetX = leftOffsetTween.update();
            
            //vary colors
            levelColor.setSaturation(225+ 25*sin(0.5*ofGetElapsedTimef()));
            levelColor.setHueAngle(ofWrap(hueCounter++,0,360));
        }

    }

    
}


void Environment::setLevel(int _level){
    currentLevel = _level;
    if (currentLevel !=prevLevel) {
        prevLevel=currentLevel;
        isNewLevel = true;
    }
}

void Environment::setLevelValues(float _noiseAmt, float _noiseAmpl, float _speedAdv, float _safeWidth, float _rightOffsetX, float _leftOffsetX){
    
    //_noiseAmpl = _noiseAmpl * sSF.x;
    //_rightOffsetX = _rightOffsetX* sSF.x;
    //_leftOffsetX = _leftOffsetX* sSF.x;
    
    
    if (isNewLevel) {
        isNewLevel = false;
        //Trigger Tweens
        int tTime = 4000;
        
        if (currentLevel==12 || currentLevel ==13 || currentLevel ==14) {
            tTime = 2000; //transition faster in the reversal section
        }
        
        if (currentGameMode==0) { //if its easy - then take longer with scoring and the width of the walls..slow down slightly
            
            _speedAdv = _speedAdv*0.9;
            _safeWidth = 1.5*_safeWidth;
            _safeWidth = ofClamp(_safeWidth, 200, 300);
            if (currentLevel>14) {
                _safeWidth = 1.2*_safeWidth;
                _safeWidth = ofClamp(_safeWidth, 100, 300);

            }
            tTime = 7000;

        }
        
         //SCALE FACTOR ADDED HERE - so i dont have to add it in a billion places later
        noiseAmtTween.setParameters( easingQuart, ofxTween::easeInOut, noiseAmt, _noiseAmt, tTime, 0);
        noiseAmplTween.setParameters( easingQuart, ofxTween::easeInOut, noiseAmplitude, _noiseAmpl*sSF.x,tTime, 0);
        speedAdvTween.setParameters( easingQuart, ofxTween::easeInOut, speedAdvance, _speedAdv,tTime, 0);
        safeWidthTween.setParameters( easingQuart, ofxTween::easeInOut, safeWidth, _safeWidth*sSF.x,tTime, 0);
        rightOffsetTween.setParameters( easingQuart, ofxTween::easeInOut, rightOffsetX, _rightOffsetX*sSF.x,tTime, 0);
        leftOffsetTween.setParameters( easingQuart, ofxTween::easeInOut, leftOffsetX, _leftOffsetX*sSF.x,tTime, 0);
        colorTween.setParameters(easingQuart, ofxTween::easeInOut, 0, 1,tTime, 0);
        newLevelColor.setSaturation(ofRandom(100,255));
        newLevelColor.setHueAngle(ofWrap(hueCounter+=ofRandom(-90,90),0,360));
       // newLevelColor.setSaturation
        

        
    }

   
    noiseAmt = noiseAmtTween.update();
    noiseAmplitude = noiseAmplTween.update();
    speedAdvance=speedAdvTween.update();
    safeWidth = safeWidthTween.update();
    leftOffsetX = leftOffsetTween.update();
    rightOffsetX = rightOffsetTween.update();
    
    levelColor.lerp(newLevelColor, colorTween.update());
    
}

float Environment::smoothStepScale(float val, float min, float max){
    
    if(val>max || val<min){
        val = ofClamp((val - min) / (max - min), 0.0, 1.0);
        val = val*val*val*(val*(val*6 - 15) + 10);
        val = ofMap(val,0,1,min,max);
    }
    
    return  val;
    
}

void Environment::setNoiseAmplitude(float _noiseAmplitude){
    noiseAmplitude = _noiseAmplitude;
}

void Environment::setNoiseAmt(float _noiseAmt){
    noiseAmt = _noiseAmt;
}

void Environment::setNoiseStep(float _noiseStep){
    noiseStep = _noiseStep;
}

void Environment::setWallSpeed(int _wallSpeed){
    speedAdvance = _wallSpeed;
}
void Environment::setCurrentMode(int gameMode){
    currentGameMode = gameMode;
}

ofPolyline Environment::getLeftWall(){
    return wallLineL;
}
ofPolyline Environment::getRightWall(){
    return wallLineR;
}
ofPolyline Environment::getLeftSafe(){
    return safeLineL;
}
ofPolyline Environment::getRightSafe(){
    return safeLineR;
}

ofColor Environment::getLevelColor(){
    return levelColor;
}
