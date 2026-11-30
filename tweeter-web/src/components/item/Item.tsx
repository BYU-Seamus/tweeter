// AI-assisted: see AI-ATTRIBUTION.md
import { Link } from "react-router-dom";
import { User } from "tweeter-shared";
import { useUserNavigation } from "../mainLayout/hooks/useUserNavigation";

interface Props {
  user: User;
  featurePath: string;
  children?: React.ReactNode;
}

const Item = (props: Props) => {
  const navigateToUser = useUserNavigation();

  return (
    <div className="col bg-light mx-0 px-0">
      <div className="container px-0">
        <div className="row mx-0 px-0">
          <div className="col-auto p-3">
            <img
              src={props.user.imageUrl}
              className="img-fluid"
              width="80"
              alt="Posting user"
            />
          </div>
          <div className="col">
            <h2>
              <b>
                {props.user.firstName} {props.user.lastName}
              </b>{" "}
              -{" "}
              <Link
                to={`/story/${encodeURIComponent(props.user.alias)}`}
                onClick={navigateToUser}
              >
                {props.user.alias}
              </Link>
            </h2>
            {props.children}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Item;
