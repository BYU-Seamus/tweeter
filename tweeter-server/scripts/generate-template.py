#!/usr/bin/env python3
"""AI-assisted: see AI-ATTRIBUTION.md. Generate repeatable SAM + Swagger definitions."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FEATURES = [
    ('register', '/user/register', 'Register a user with dummy credentials and return the dummy user and auth token.', 'RegisterRequest', 'AuthResponse'),
    ('login', '/user/login', 'Log in with nonempty credentials and return the dummy user and auth token.', 'LoginRequest', 'AuthResponse'),
    ('logout', '/user/logout', 'Acknowledge logout; persistent session invalidation is added in milestone 4A.', 'AuthenticatedRequest', 'TweeterResponse'),
    ('getUser', '/user/get', 'Look up a dummy user by alias; return null if the alias is unknown.', 'UserRequest', 'UserResponse'),
    ('followers', '/follower/list', 'Return a cursor-based page of dummy followers and a hasMore flag.', 'PagedUserRequest', 'PagedUserResponse'),
    ('followees', '/followee/list', 'Return a cursor-based page of dummy followees and a hasMore flag.', 'PagedUserRequest', 'PagedUserResponse'),
    ('followerCount', '/follower/count', 'Return the dummy follower count, an integer between 1 and 10.', 'UserRequest', 'CountResponse'),
    ('followeeCount', '/followee/count', 'Return the dummy followee count, an integer between 1 and 10.', 'UserRequest', 'CountResponse'),
    ('isFollower', '/follow/is-follower', 'Return the dummy following relationship between followerAlias and userAlias.', 'IsFollowerRequest', 'IsFollowerResponse'),
    ('follow', '/follow/create', 'Acknowledge following a user and return dummy follower and followee counts.', 'UserRequest', 'FollowResponse'),
    ('unfollow', '/follow/delete', 'Acknowledge unfollowing a user and return dummy follower and followee counts.', 'UserRequest', 'FollowResponse'),
    ('feed', '/status/feed', 'Return a cursor-based page of dummy feed statuses and a hasMore flag.', 'PagedStatusRequest', 'PagedStatusResponse'),
    ('story', '/status/story', 'Return a cursor-based page of dummy story statuses and a hasMore flag.', 'PagedStatusRequest', 'PagedStatusResponse'),
    ('postStatus', '/status/post', 'Acknowledge a valid status post; milestone 3 does not persist posts.', 'PostStatusRequest', 'TweeterResponse'),
]

def ref(name):
    return {'$ref': '#/definitions/' + name}

def obj(properties, required=None):
    return {'type': 'object', 'properties': properties, 'required': list(properties) if required is None else required}

string = {'type': 'string', 'minLength': 1}
boolean = {'type': 'boolean'}
number = {'type': 'number'}
user = obj({key: string for key in ('firstName', 'lastName', 'alias', 'imageUrl')})
token = obj({'token': string, 'timestamp': number})
status = obj({'post': string, 'user': ref('UserDto'), 'timestamp': number})
auth = {'authToken': ref('AuthTokenDto')}
user_request = {**auth, 'userAlias': string}
credentials = {'alias': string, 'password': string}
success = {'success': boolean, 'message': {'type': 'string'}}
def response(properties):
    return obj({**success, **properties}, ['success', *properties])

def nullable(name):
    # Swagger 2.0 cannot describe null with a union; x-nullable documents it.
    return {**ref(name), 'x-nullable': True}

def paged(kind):
    return {**obj({**user_request, 'pageSize': {'type': 'integer', 'minimum': 1, 'maximum': 100}, 'lastItem': nullable(kind)}), 'description': 'Send lastItem as null for the first page, otherwise the last returned item DTO.'}

def paged_response(kind):
    return response({'items': {'type': 'array', 'items': ref(kind)}, 'hasMore': boolean})

definitions = {
    'UserDto': user, 'AuthTokenDto': token, 'StatusDto': status,
    'AuthenticatedRequest': obj(auth), 'LoginRequest': obj(credentials),
    'RegisterRequest': obj({**credentials, **{k: string for k in ('firstName', 'lastName', 'imageStringBase64', 'imageFileExtension')}}),
    'UserRequest': obj(user_request), 'IsFollowerRequest': obj({**user_request, 'followerAlias': string}),
    'PagedUserRequest': paged('UserDto'), 'PagedStatusRequest': paged('StatusDto'),
    'PostStatusRequest': obj({**auth, 'status': ref('StatusDto')}),
    'TweeterResponse': response({}), 'AuthResponse': response({'user': ref('UserDto'), **auth}),
    'UserResponse': response({'user': nullable('UserDto')}),
    'PagedUserResponse': paged_response('UserDto'), 'PagedStatusResponse': paged_response('StatusDto'),
    'CountResponse': response({'count': {'type': 'integer', 'minimum': 1, 'maximum': 10}}),
    'IsFollowerResponse': response({'isFollower': boolean}),
    'FollowResponse': response({'followerCount': {'type': 'integer'}, 'followeeCount': {'type': 'integer'}}),
}
headers = {'method.response.header.Access-Control-Allow-Origin': "'*'"}
response_headers = {'Access-Control-Allow-Origin': {'type': 'string'}}
resources = {}
paths = {}
doc_parts = []

def context(why, must):
    return {'com.aws.cloudformation.Context': {'why': why, 'must': must}}

for name, path, description, req, res in FEATURES:
    logical = name[0].upper() + name[1:] + 'Function'
    uri = {'Fn::Sub': 'arn:${AWS::Partition}:apigateway:${AWS::Region}:lambda:path/2015-03-31/functions/${' + logical + '.Arn}/invocations'}
    paths[path] = {'post': {
        'operationId': name, 'summary': name, 'description': description,
        'consumes': ['application/json'], 'produces': ['application/json'],
        'parameters': [{'in': 'body', 'name': 'request', 'required': True, 'schema': ref(req)}],
        'responses': {code: {'description': desc, 'headers': response_headers, 'schema': ref(res if code == '200' else 'TweeterResponse')}
                      for code, desc in [('200', 'Success'), ('400', 'Invalid request'), ('500', 'Internal server error')]},
        'x-amazon-apigateway-integration': {
            'type': 'aws', 'httpMethod': 'POST', 'uri': uri, 'passthroughBehavior': 'never',
            'requestTemplates': {'application/json': "$input.json('$')"},
            'responses': {
                'default': {'statusCode': '200', 'responseParameters': headers},
                '.*bad-request.*': {'statusCode': '400', 'responseParameters': headers, 'responseTemplates': {'application/json': '{"success":false,"message":"Invalid request"}'}},
                '^(?!.*bad-request).*.+': {'statusCode': '500', 'responseParameters': headers, 'responseTemplates': {'application/json': '{"success":false,"message":"Internal server error"}'}},
            },
        },
    }}
    doc_parts.append({'location': {'type': 'METHOD', 'path': path, 'method': 'POST'}, 'properties': {'description': description}})
    resources[logical] = {
        'Type': 'AWS::Serverless::Function',
        'Metadata': context('One Lambda per milestone feature; delegates to a server service.', 'Return DTOs and keep FakeData on the server.'),
        'Properties': {'Handler': 'lambda.' + name, 'Role': {'Fn::GetAtt': ['LambdaRole', 'Arn']},
                       'Events': {'Api': {'Type': 'Api', 'Properties': {'RestApiId': {'Ref': 'TweeterApi'}, 'Path': path, 'Method': 'POST'}}}},
    }
    resources[logical + 'Logs'] = {
        'Type': 'AWS::Logs::LogGroup', 'DeletionPolicy': 'Retain', 'UpdateReplacePolicy': 'Retain',
        'Metadata': context('Keep short-lived diagnostic logs without storing request bodies.', 'Retain logs on stack deletion.'),
        'Properties': {'LogGroupName': {'Fn::Sub': '/aws/lambda/${' + logical + '}'}, 'RetentionInDays': 7},
    }

swagger = {
    'swagger': '2.0', 'info': {'title': 'Tweeter Milestone 3 API', 'version': '1.0.0', 'description': 'All 14 milestone 3 features. Tokens are carried in JSON bodies. Dummy data is not persisted.'},
    'schemes': ['https'], 'paths': paths, 'definitions': definitions,
    'x-amazon-apigateway-documentation': {'version': '1.0.0', 'documentationParts': doc_parts},
    'x-amazon-apigateway-gateway-responses': {key: {
        'responseParameters': {'gatewayresponse.header.Access-Control-Allow-Origin': "'*'", 'gatewayresponse.header.Access-Control-Allow-Headers': "'Content-Type'"},
        'responseTemplates': {'application/json': '{"success":false,"message":"' + message + '"}'},
    } for key, message in [('DEFAULT_4XX', 'Invalid request'), ('DEFAULT_5XX', 'Internal server error')]},
}
resources['LambdaRole'] = {
    'Type': 'AWS::IAM::Role',
    'Metadata': context('Dummy-data Lambdas need logging only, with no database or storage permissions.', 'Do not add FullAccess policies.'),
    'Properties': {
        'AssumeRolePolicyDocument': {'Version': '2012-10-17', 'Statement': [{'Effect': 'Allow', 'Principal': {'Service': 'lambda.amazonaws.com'}, 'Action': 'sts:AssumeRole'}]},
        'Policies': [{'PolicyName': 'WriteFeatureLogs', 'PolicyDocument': {'Version': '2012-10-17', 'Statement': [{'Effect': 'Allow', 'Action': ['logs:CreateLogStream', 'logs:PutLogEvents'], 'Resource': {'Fn::Sub': 'arn:${AWS::Partition}:logs:${AWS::Region}:${AWS::AccountId}:log-group:/aws/lambda/${AWS::StackName}-*:*'}}]}}],
    },
}
resources['TweeterApi'] = {
    'Type': 'AWS::Serverless::Api',
    'Metadata': context('REST API matches the course direct-integration examples and Swagger export.', 'Preserve 14 documented POST methods and error CORS.'),
    'Properties': {'StageName': 'prod', 'EndpointConfiguration': 'REGIONAL', 'DefinitionBody': swagger,
                   'Cors': {'AllowMethods': "'POST,OPTIONS'", 'AllowHeaders': "'Content-Type'", 'AllowOrigin': "'*'"},
                   'MethodSettings': [{'ResourcePath': '/*', 'HttpMethod': '*', 'ThrottlingBurstLimit': 10, 'ThrottlingRateLimit': 5}]},
}
template = {
    'AWSTemplateFormatVersion': '2010-09-09', 'Transform': 'AWS::Serverless-2016-10-31',
    'Description': 'Tweeter M3: 14 Lambda handlers behind a documented REST API, with server-only dummy data.',
    'Metadata': {'AWSToolsMetrics': {'AWSAgentToolkit': 'aws-cloudformation@3'}},
    'Globals': {'Function': {'Runtime': 'nodejs22.x', 'CodeUri': 'artifacts/lambda.zip', 'Timeout': 10, 'MemorySize': 128}},
    'Resources': resources,
    'Outputs': {'ApiUrl': {'Description': 'Set VITE_SERVER_URL to this stage URL.', 'Value': {'Fn::Sub': 'https://${TweeterApi}.execute-api.${AWS::Region}.${AWS::URLSuffix}/prod'}},
                'RestApiId': {'Description': 'REST API ID for smoke tests and Swagger export.', 'Value': {'Ref': 'TweeterApi'}}},
}
(ROOT / 'template.yaml').write_text(json.dumps(template, indent=2) + '\n')
print('Generated template.yaml:', len(FEATURES), 'features,', (ROOT / 'template.yaml').stat().st_size, 'bytes')
