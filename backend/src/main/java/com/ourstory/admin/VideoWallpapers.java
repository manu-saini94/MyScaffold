package com.ourstory.admin;

/**
 * The uploaded video wallpapers as the scene rules see them (implemented in com.ourstory.video): their sampled tones
 * for the contrast check, and whether one can be chosen.
 */
public interface VideoWallpapers extends ThemeContrast.VideoTones {

    /** Whether the video exists and has its poster and tones (an upload is choosable only then). */
    boolean isReady(String videoId);
}
