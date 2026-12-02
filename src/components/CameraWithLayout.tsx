import type { ComponentProps } from 'react';
import Camera from './Camera';

// Camera/useCamera owns composition, confirmation and upload. The parent closes
// the camera after receiving the completed capture.
export default function CameraWithLayout(props: ComponentProps<typeof Camera>) {
    return <Camera {...props} />;
}
