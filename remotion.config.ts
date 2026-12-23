import { Config } from '@remotion/cli/config';

// Optimized defaults for 1080x1920 vertical MP4 rendering on a 4-vCPU Linux VM
Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
Config.setCodec('h264');
Config.setPixelFormat('yuv420p');
Config.setConcurrency(2);
Config.setPublicDir('public');
