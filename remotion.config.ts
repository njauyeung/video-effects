import {Config} from '@remotion/cli/config';

// Sample footage lives in /samples, so staticFile('clip-a.mp4') resolves there.
Config.setPublicDir('./samples');
Config.setVideoImageFormat('jpeg');
