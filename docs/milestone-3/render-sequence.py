#!/usr/bin/env python3
"""AI-assisted: see AI-ATTRIBUTION.md. Render the implemented success-path sequence."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib import colors
from reportlab.pdfbase.pdfmetrics import stringWidth

ROOT = Path(__file__).resolve().parents[2]
out = ROOT / 'output/pdf/post-status-sequence.pdf'
out.parent.mkdir(parents=True, exist_ok=True)
W, H = 1510, 1010
c = canvas.Canvas(str(out), pagesize=(W, H))
c.setTitle('Tweeter Milestone 3 - Successful status post')
c.setAuthor('Seamus Morrison; AI-assisted diagram, see AI-ATTRIBUTION.md')
navy = colors.HexColor('#19324a')
blue = colors.HexColor('#176b91')
xs = [95 + i * 164 for i in range(9)]
labels = [(':PostStatus', 'React component'), (':PostStatusPresenter', 'client presenter'),
          ('observer:PostStatusObserver', 'component listener'), (':StatusService', 'client service'),
          (':ServerFacade', 'client network facade'), (':ClientCommunicator', 'HTTP transport'),
          (':API Gateway', 'REST API / prod'), ('postStatus:handler', 'Lambda / StatusHandlers'),
          (':StatusService', 'server service')]
c.setFillColor(navy);c.setFont('Helvetica-Bold', 23)
c.drawString(38, H-45, 'Successful status post | Milestone 3')
c.setFont('Helvetica', 12)
c.drawString(38, H-67, 'Implemented path from submitPost(event) to the success notification; time flows downward.')
c.setFillColor(colors.HexColor('#eaf3f8'));c.rect(32,H-105,164*6+5,24,fill=1,stroke=0)
c.setFillColor(navy);c.setFont('Helvetica-Bold',11);c.drawString(42,H-98,'BROWSER / CLIENT')
c.setFillColor(colors.HexColor('#e8f2e9'));c.rect(32+164*6+7,H-105,448,24,fill=1,stroke=0)
c.setFillColor(navy);c.drawString(1042,H-98,'AWS / SERVER')
for x, (name,role) in zip(xs,labels):
    c.setStrokeColor(navy);c.setFillColor(colors.white);c.rect(x-77,H-158,154,45,fill=1)
    c.setFillColor(navy);c.setFont('Helvetica-Bold',9.4);c.drawCentredString(x,H-131,name)
    c.setFont('Helvetica',9.5);c.drawCentredString(x,H-147,role)
    c.setStrokeColor(colors.HexColor('#aab5c0'));c.setDash(4,4);c.line(x,H-158,x,160);c.setDash()

# Kind: call=solid filled head, async=solid open head, return=dashed open head.
events = [
(-1,0,'submitPost(event)', 'call'),
(0,1,'submitPost(post, currentUser, authToken)', 'async'),
(1,2,'setLoading(true)', 'call'),
(1,2,'displayInfoMessage("Posting status...", 0)', 'call'),
(2,1,'postingStatusMessageId', 'return'),
(1,1,'new Status(post, currentUser, Date.now())', 'call'),
(1,3,'await postStatus(authToken, status)', 'call'),
(3,4,'await postStatus({ authToken: authToken.dto, status: status.dto })', 'call'),
(4,5,'await doPost(request, Endpoints.postStatus)', 'call'),
(5,6,'fetch: POST /status/post, JSON body', 'async'),
(6,7,'invoke with parsed request (direct integration)', 'async'),
(7,7,'validate token + status; reconstruct domain objects', 'call'),
(7,8,'await postStatus(AuthToken.fromDto(...), Status.fromDto(...))', 'call'),
(8,7,'resolved void (M3 acknowledges; no persistence)', 'return'),
(7,6,'{ success: true }', 'return'),
(6,5,'HTTP 200 + JSON + Access-Control-Allow-Origin', 'return'),
(5,5,'await response.json(); check HTTP status and success', 'call'),
(5,4,'resolved TweeterResponse', 'return'),
(4,3,'resolved void', 'return'),
(3,1,'resolved void; presenter resumes after await', 'return'),
(1,2,'setPost("")', 'call'),
(1,2,'displayInfoMessage("Status posted!", 2000)', 'call'),
]

def arrow(a,b,y,label,kind):
    x1 = 37 if a == -1 else xs[a]
    x2 = xs[b]
    c.setStrokeColor(blue if kind != 'return' else navy)
    c.setLineWidth(1.2)
    c.setDash(4,3) if kind == 'return' else c.setDash()
    if a == b:
        end=x1+45
        c.line(x1,y+3,end,y+3);c.line(end,y+3,end,y-9);c.line(end,y-9,x1,y-9)
        x2=x1; x1=end; yhead=y-9
        labelx=end+6
    else:
        c.line(x1,y,x2,y);yhead=y
        labelx=min(x1,x2)+7
    c.setDash()
    direction=1 if x2>x1 else -1
    path=c.beginPath();path.moveTo(x2-direction*7,yhead+4);path.lineTo(x2,yhead);path.lineTo(x2-direction*7,yhead-4)
    if kind=='call':path.close()
    c.drawPath(path,stroke=1,fill=1 if kind=='call' else 0)
    c.setFillColor(navy);c.setFont('Helvetica',10.2)
    labelx = min(labelx, W-38-stringWidth(label, "Helvetica", 10.2))
    c.drawString(labelx,y+8,label)

for i,(a,b,label,kind) in enumerate(events):
    y=H-190-i*27
    arrow(a,b,y,label,kind)

c.setFillColor(navy);c.setFont('Helvetica-Bold',11)
c.drawString(38,143,'Asynchronous behavior')
c.setFont('Helvetica',10.5)
c.drawString(38,125,'The component calls the async presenter without awaiting it. Each awaited network/service promise resumes its caller later; the browser stays responsive.')
c.drawString(38,107,'Open heads mark asynchronous sends; dashed arrows show resolved results; filled heads show calls. The Lambda wrapper awaits the server service.')
c.setFont('Helvetica-Bold',11);c.drawString(38,84,'Scope and cleanup')
c.setFont('Helvetica',10.5)
c.drawString(38,66,'The requested success sequence ends at the listener notification. After that call, the existing finally block deletes the posting message and calls setLoading(false).')
c.drawString(38,48,'CORS preflight, when needed, occurs before POST and does not invoke Lambda. No FakeData call is needed to acknowledge a post in M3.')
c.setFont('Helvetica',9);c.drawRightString(W-38,25,'AI-assisted: see AI-ATTRIBUTION.md | source: render-sequence.py | 1 / 1')
c.save()
# Keep the submission artifact beside its reviewable source.
(ROOT/'docs/milestone-3/post-status-sequence.pdf').write_bytes(out.read_bytes())
print(out)
