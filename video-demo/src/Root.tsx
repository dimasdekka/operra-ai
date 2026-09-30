import "./index.css";
import { Composition, Folder } from "remotion";
import { DemoScene, OperraDemo } from "./Composition";
import timeline from "./timeline.json";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="OperraDemo"
        component={OperraDemo}
        width={1920}
        height={1080}
        fps={30}
        durationInFrames={14400}
      />
      <Folder name="Scenes">
        {timeline.map((segment) => (
          <Composition
            key={segment.id}
            id={`Scene-${segment.id}`}
            component={DemoScene}
            defaultProps={{ segment }}
            width={1920}
            height={1080}
            fps={30}
            durationInFrames={segment.duration}
          />
        ))}
      </Folder>
    </>
  );
};
