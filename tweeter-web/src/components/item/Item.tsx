import { Link } from "react-router-dom";
import { Status, User } from "tweeter-shared";
import { useUserNavigation } from "../mainLayout/hooks/useUserNavigation";
import Post from "./Post";

interface Props<T extends User | Status> {
  item: T;
  featurePath: string;
}

const Item = <T extends User | Status>(props: Props<T>) => {
  const navigateToUser = useUserNavigation();

  const user: User = props.item instanceof User ? props.item : props.item.user;

  return (
    <div className="col bg-light mx-0 px-0">
      <div className="container px-0">
        <div className="row mx-0 px-0">
          <div className="col-auto p-3">
            <img
              src={user.imageUrl}
              className="img-fluid"
              width="80"
              alt="Posting user"
            />
          </div>
          <div className="col">
            <h2>
              <b>
                {user.firstName} {user.lastName}
              </b>{" "}
              -{" "}
              <Link
                to={`${props.featurePath}/${user.alias}`}
                onClick={navigateToUser}
              >
                {user.alias}
              </Link>
            </h2>
            {props.item instanceof Status ? (
              <>
                {props.item.formattedDate}
                <br />
                <Post status={props.item} featurePath={props.featurePath} />
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Item;
