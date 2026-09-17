import { OverlayTrigger, Tooltip } from "react-bootstrap";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useMessageActions } from "../toaster/MessageHooks";
import { OverlayChildren } from "react-bootstrap/esm/Overlay";

interface Props {
  onClick : React.MouseEventHandler<HTMLButtonElement> | undefined
  overlay: OverlayChildren,
  icon: JSX.Element
}

const OAuth = ({onClick, overlay, icon}: Props) => {
  const { displayInfoMessage } = useMessageActions();

  const displayInfoMessageWithDarkBackground = (message: string): void => {
    displayInfoMessage(
      message,
      3000,
      "text-white bg-primary"
    );
  };

  return (
      <button
        type="button"
        className="btn btn-link btn-floating mx-1"
        onClick={onClick}
      >
        <OverlayTrigger
          placement="top"
          overlay={overlay}
        >
        {icon}
        </OverlayTrigger>
      </button>
  );
}

export default OAuth;
