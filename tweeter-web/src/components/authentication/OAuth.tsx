import { OverlayTrigger } from "react-bootstrap";
import { OverlayChildren } from "react-bootstrap/esm/Overlay";

interface Props {
  onClick : React.MouseEventHandler<HTMLButtonElement> | undefined
  overlay: OverlayChildren,
  icon: JSX.Element
}

const OAuth = ({onClick, overlay, icon}: Props) => {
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
