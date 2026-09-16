
interface Props {
    onEnter: (event: React.KeyboardEvent<HTMLElement>) => void,
    setAlias: React.Dispatch<React.SetStateAction<string>>,
    setPassword: React.Dispatch<React.SetStateAction<string>>,
}

const AuthenticationFields = ({onEnter, setAlias, setPassword}: Props) => {
    return (
        <>
            <div className="form-floating">
              <input
                type="text"
                className="form-control"
                size={50}
                id="aliasInput"
                placeholder="name@example.com"
                onKeyDown={onEnter}
                onChange={(event) => setAlias(event.target.value)}
              />
              <label htmlFor="aliasInput">Alias</label>
            </div>
            <div className="form-floating">
              <input
                type="password"
                className="form-control"
                id="passwordInput"
                placeholder="Password"
                onKeyDown={onEnter}
                onChange={(event) => setPassword(event.target.value)}
              />
              <label htmlFor="passwordInput">Password</label>
            </div>
        </>
    );
}

export default AuthenticationFields;
